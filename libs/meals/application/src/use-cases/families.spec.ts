import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';

import { Uuid } from '@meal-today/domain-driven-design-domain';
import {
  AloneInFamilyException,
  AlreadyInFamilyException,
  NotAloneInFamilyException,
} from '@meal-today/meals-domain';
import {
  changesBetween,
  dishesFrom,
  FieldStore,
  Hlc,
  snapshotOfDishes,
} from '@meal-today/meals-sync';

import { FamilyLinkNotFoundException } from '../exceptions/family-link-not-found.exception';
import { GetFamilyQuery } from '../queries/get-family.query';
import { GetFamilyLinkQuery } from '../queries/get-family-link.query';
import { PullChangesQuery } from '../queries/pull-changes.query';
import {
  FixedClock,
  ImmediateUnitOfWork,
  InMemoryFamilies,
  InMemoryFields,
} from '../test-support/fakes';
import { JoinFamilyUseCase } from './join-family.use-case';
import { LeaveFamilyUseCase } from './leave-family.use-case';
import { PushChangesUseCase } from './push-changes.use-case';
import { FAMILY_LINK_DAYS, ShareFamilyLinkUseCase } from './share-family-link.use-case';

const ANA = 'ana';
const LUIS = 'luis';
const EVA = 'eva';
const PHONE = Uuid.fromString('aaaaaaaa-1111-4111-8111-111111111111');
const PISTO = '3f2b6c1e-8a4d-4c2e-9b1a-0d5e7f6a8b11';
const OTHER_PISTO = '7a9c2d4e-1b3f-4e5a-8c6d-2f4a6b8c0d22';
const LENTEJAS = '5d1e7a3b-2c4f-4b6a-9e8d-1a3c5e7f9b33';
const NOW = 1_800_000_000_000;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const stamp = (time: number) => new Hlc({ time, counter: 0, deviceId: PHONE }).toPrimitives();
const created = (id: string, name: string, time: number) =>
  changesBetween(new Map(), snapshotOfDishes([{ id, name, ingredients: [] }]), stamp(time));

describe('families', () => {
  let fields: InMemoryFields;
  let families: InMemoryFamilies;
  let clock: FixedClock;
  let push: PushChangesUseCase;
  let pull: PullChangesQuery;
  let share: ShareFamilyLinkUseCase;
  let join: JoinFamilyUseCase;
  let leave: LeaveFamilyUseCase;
  let family: GetFamilyQuery;
  let link: GetFamilyLinkQuery;

  /** What a person sees on a device that pulls everything. */
  const seenBy = async (userId: string) => {
    const store = new FieldStore();
    for (let since = 0, hasMore = true; hasMore; ) {
      const page = await pull.execute({ userId, since });
      for (const change of page.changes) store.apply(change);
      ({ cursor: since, hasMore } = page);
    }

    return store;
  };
  const names = async (userId: string) =>
    dishesFrom(await seenBy(userId))
      .map(({ name }) => name)
      .sort();
  /** `who` joins the family of `host`, with a link `host` shares. */
  const joins = async (who: string, host: string) => {
    const { token } = await share.execute({ userId: host });
    await join.execute({ userId: who, token });
  };

  beforeEach(() => {
    fields = new InMemoryFields();
    families = new InMemoryFamilies(fields);
    clock = new FixedClock(NOW);
    const uow = new ImmediateUnitOfWork();
    push = new PushChangesUseCase(fields, families, uow, clock);
    pull = new PullChangesQuery(fields, families);
    share = new ShareFamilyLinkUseCase(families, uow, clock);
    join = new JoinFamilyUseCase(families, fields, uow, clock);
    leave = new LeaveFamilyUseCase(families, fields, uow);
    family = new GetFamilyQuery(families, clock);
    link = new GetFamilyLinkQuery(families, clock);
  });

  test('joining brings your recipes, and dishes with the same name merge', async () => {
    await push.execute({ userId: ANA, changes: created(PISTO, 'Pisto', NOW - 5000) });
    await push.execute({
      userId: LUIS,
      changes: [
        ...created(OTHER_PISTO, 'pisto', NOW - 3000),
        ...created(LENTEJAS, 'Lentejas', NOW - 3000),
      ],
    });

    await joins(LUIS, ANA);

    assert.deepEqual(await names(ANA), ['Lentejas', 'Pisto']);
    assert.deepEqual(await names(LUIS), ['Lentejas', 'Pisto']);
    const ana = await pull.execute({ userId: ANA, since: 0 });
    const luis = await pull.execute({ userId: LUIS, since: 0 });
    assert.equal(ana.familyId, luis.familyId);
    assert.equal(ana.recipeBookId, luis.recipeBookId);
    assert.deepEqual(
      (await family.execute({ userId: LUIS })).members.map(({ userId }) => userId),
      [ANA, LUIS],
    );
  });

  test('a ban is only for whoever made it, and goes with them when they leave', async () => {
    await joins(LUIS, ANA);
    await push.execute({ userId: ANA, changes: created(PISTO, 'Pisto', NOW - 5000) });
    await push.execute({
      userId: LUIS,
      changes: [
        { record: `dish/${PISTO}`, field: 'bannedAt', value: '2026-12-20', hlc: stamp(NOW - 1000) },
      ],
    });

    assert.equal((await seenBy(LUIS)).value(`dish/${PISTO}`, 'bannedAt'), '2026-12-20');
    assert.equal((await seenBy(ANA)).value(`dish/${PISTO}`, 'bannedAt'), null);

    await leave.execute({ userId: LUIS, keepCopy: true });

    assert.equal((await seenBy(LUIS)).value(`dish/${PISTO}`, 'bannedAt'), '2026-12-20');
    const left = (await fields.findAll(await families.familyOf(ANA))).map(({ field }) => field);
    assert.ok(!left.includes(`bannedAt/${LUIS}`));
  });

  test('leaving with a copy takes the recipes; without one, nothing; and each side goes its way', async () => {
    await joins(LUIS, ANA);
    await joins(EVA, LUIS);
    await push.execute({ userId: ANA, changes: created(PISTO, 'Pisto', NOW - 5000) });

    await leave.execute({ userId: LUIS, keepCopy: true });
    await leave.execute({ userId: EVA, keepCopy: false });
    await push.execute({ userId: ANA, changes: created(LENTEJAS, 'Lentejas', NOW - 1000) });

    assert.deepEqual(await names(ANA), ['Lentejas', 'Pisto']);
    assert.deepEqual(await names(LUIS), ['Pisto']);
    assert.deepEqual(await names(EVA), []);
    assert.notEqual(
      (await pull.execute({ userId: LUIS, since: 0 })).recipeBookId,
      (await pull.execute({ userId: ANA, since: 0 })).recipeBookId,
    );
  });

  test('only someone alone can join, nobody joins twice, and someone alone has nothing to leave', async () => {
    await joins(LUIS, ANA);
    const { token: toEva } = await share.execute({ userId: EVA });
    const { token: toAna } = await share.execute({ userId: ANA });

    assert.deepEqual(await link.execute({ userId: LUIS, token: toEva }), {
      members: [{ userId: EVA, name: EVA, avatar: null }],
      isYours: false,
      mustLeaveFirst: true,
    });
    await assert.rejects(join.execute({ userId: LUIS, token: toEva }), NotAloneInFamilyException);
    await assert.rejects(join.execute({ userId: LUIS, token: toAna }), AlreadyInFamilyException);
    await assert.rejects(leave.execute({ userId: EVA, keepCopy: true }), AloneInFamilyException);
  });

  test('a link lasts a week, and a new one replaces it', async () => {
    const first = await share.execute({ userId: ANA });
    const second = await share.execute({ userId: ANA });

    await assert.rejects(
      join.execute({ userId: LUIS, token: first.token }),
      FamilyLinkNotFoundException,
    );
    assert.equal((await family.execute({ userId: ANA })).link?.token, second.token);

    clock.time = NOW + FAMILY_LINK_DAYS * DAY_IN_MS;

    await assert.rejects(
      link.execute({ userId: LUIS, token: second.token }),
      FamilyLinkNotFoundException,
    );
    await assert.rejects(
      join.execute({ userId: LUIS, token: second.token }),
      FamilyLinkNotFoundException,
    );
    assert.equal((await family.execute({ userId: ANA })).link, null);
  });
});
