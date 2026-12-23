import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { NestApplication } from '@nestjs/core';
import type { Kysely } from 'kysely';

import type { UnknownAny } from '@meal-today/custom-types';
import type { Database } from '@meal-today/database';
import { Uuid } from '@meal-today/domain-driven-design-domain';
import {
  changesBetween,
  dishesFrom,
  type FieldChange,
  FieldStore,
  Hlc,
  snapshotOfDishes,
} from '@meal-today/meals-sync';

import { callAuth, signUp, startTestApp } from './test-support/test-app.js';

const PHONE = Uuid.fromString('aaaaaaaa-1111-4111-8111-111111111111');
const PISTO = '3f2b6c1e-8a4d-4c2e-9b1a-0d5e7f6a8b11';
const OTHER_PISTO = '7a9c2d4e-1b3f-4e5a-8c6d-2f4a6b8c0d22';
const LENTEJAS = '5d1e7a3b-2c4f-4b6a-9e8d-1a3c5e7f9b33';

const stamp = (ago: number) =>
  new Hlc({ time: Date.now() - ago, counter: 0, deviceId: PHONE }).toPrimitives();
const dish = (id: string, name: string, ago: number) =>
  changesBetween(new Map(), snapshotOfDishes([{ id, name, ingredients: [] }]), stamp(ago));

describe('Family API', () => {
  let app: NestApplication;
  let db: Kysely<Database>;
  let url: string;

  async function call(method: string, path: string, cookie: string, body?: object) {
    const response = await fetch(`${url}/api/v1/${path}`, {
      method,
      headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();

    return { status: response.status, body: (text ? JSON.parse(text) : null) as UnknownAny };
  }

  const push = async (cookie: string, changes: FieldChange[]) => {
    const answer = await call('POST', 'meals/sync/push', cookie, { changes });
    assert.equal(answer.status, 200, JSON.stringify(answer.body));
  };

  async function pullAll(cookie: string) {
    const store = new FieldStore();
    let page: UnknownAny = { cursor: 0, hasMore: true };

    while (page.hasMore) {
      const answer = await call('GET', `meals/sync/pull?since=${page.cursor}`, cookie);
      assert.equal(answer.status, 200, JSON.stringify(answer.body));
      page = answer.body;
      for (const change of page.changes) store.apply(change);
    }

    return { store, familyId: page.familyId as string };
  }

  const names = async (cookie: string) =>
    dishesFrom((await pullAll(cookie)).store)
      .map(({ name }) => name)
      .sort();

  before(async () => {
    ({ app, db, url } = await startTestApp());
  });

  after(() => app?.close());

  test('is only for signed-in users', async () => {
    assert.equal((await call('GET', 'family', '')).status, 401);
    assert.equal((await call('POST', 'family/link', '')).status, 401);
  });

  test('a link brings someone into the family, with their recipes; bans stay each one’s', async () => {
    const ana = await signUp(url, 'ana_family');
    const luis = await signUp(url, 'luis_family');
    await push(ana, dish(PISTO, 'Pisto', 5000));
    await push(luis, [
      ...dish(OTHER_PISTO, 'pisto', 3000),
      ...dish(LENTEJAS, 'Lentejas', 3000),
      { record: `dish/${LENTEJAS}`, field: 'bannedAt', value: '2026-12-20', hlc: stamp(2000) },
    ]);

    const alone = await call('GET', 'family', ana);
    assert.equal(alone.status, 200);
    assert.deepEqual(
      alone.body.members.map(({ name }: UnknownAny) => name),
      ['ana_family'],
    );
    assert.equal(alone.body.link, null);

    const shared = await call('POST', 'family/link', ana);
    assert.equal(shared.status, 200);
    const { token } = shared.body;

    const opened = await call('GET', `family/links/${token}`, luis);
    assert.equal(opened.status, 200);
    assert.equal(opened.body.isYours, false);
    assert.equal(opened.body.mustLeaveFirst, false);
    assert.equal(
      (await call('GET', `family/links/${Uuid.generate().toPrimitives()}`, luis)).status,
      404,
    );

    assert.equal((await call('POST', `family/links/${token}/join`, luis)).status, 204);

    assert.deepEqual(await names(ana), ['Lentejas', 'Pisto']);
    assert.deepEqual(await names(luis), ['Lentejas', 'Pisto']);
    assert.equal((await pullAll(ana)).familyId, (await pullAll(luis)).familyId);
    assert.equal((await pullAll(ana)).store.value(`dish/${LENTEJAS}`, 'bannedAt'), null);
    assert.equal((await pullAll(luis)).store.value(`dish/${LENTEJAS}`, 'bannedAt'), '2026-12-20');
    assert.equal((await call('GET', 'family', ana)).body.members.length, 2);
    assert.equal((await call('POST', `family/links/${token}/join`, luis)).status, 422);

    // Leaving with a copy: the recipes and the ban go along, and each side goes its way.
    assert.equal((await call('POST', 'family/leave', luis, { keepCopy: true })).status, 204);
    await push(ana, dish('9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', 'Paella', 1000));
    assert.deepEqual(await names(ana), ['Lentejas', 'Paella', 'Pisto']);
    assert.deepEqual(await names(luis), ['Lentejas', 'Pisto']);
    assert.equal((await pullAll(luis)).store.value(`dish/${LENTEJAS}`, 'bannedAt'), '2026-12-20');
    assert.equal((await call('POST', 'family/leave', luis, { keepCopy: true })).status, 422);
  });

  test('deleting your account takes your bans, and the family when you were the last one', async () => {
    const eva = await signUp(url, 'eva_family');
    const pablo = await signUp(url, 'pablo_family');
    await push(eva, dish(PISTO, 'Pisto', 5000));
    const { token } = (await call('POST', 'family/link', eva)).body;
    await call('POST', `family/links/${token}/join`, pablo);
    await push(pablo, [
      { record: `dish/${PISTO}`, field: 'bannedAt', value: '2026-12-20', hlc: stamp(1000) },
    ]);
    const { familyId } = await pullAll(eva);
    const { id: pabloId } = await db
      .selectFrom('user')
      .select('id')
      .where('username', '=', 'pablo_family')
      .executeTakeFirstOrThrow();
    const bans = () =>
      db
        .selectFrom('mealField')
        .select('field')
        .where('familyId', '=', familyId)
        .where('field', '=', `bannedAt/${pabloId}`)
        .execute();
    assert.equal((await bans()).length, 1);

    const deleted = await callAuth(
      url,
      'delete-user',
      { password: 'Password1234!' },
      { cookie: pablo },
    );
    assert.equal(deleted.status, 200, await deleted.clone().text());
    assert.equal((await bans()).length, 0);

    await callAuth(url, 'delete-user', { password: 'Password1234!' }, { cookie: eva });
    const left = await db.selectFrom('family').select('id').where('id', '=', familyId).execute();
    assert.equal(left.length, 0);
  });
});
