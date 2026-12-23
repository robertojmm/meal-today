import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';

import { Uuid } from '@meal-today/domain-driven-design-domain';
import {
  changesBetween,
  dayFrom,
  dishesFrom,
  type FieldChange,
  FieldStore,
  Hlc,
  personalStore,
  snapshotOfDay,
  snapshotOfDishes,
  snapshotOfShoppingList,
} from '@meal-today/meals-sync';

import { PullChangesQuery } from '../queries/pull-changes.query';
import {
  FixedClock,
  ImmediateUnitOfWork,
  InMemoryFamilies,
  InMemoryFields,
} from '../test-support/fakes';
import { CLOCK_TOLERANCE_IN_MS, PushChangesUseCase } from './push-changes.use-case';

const USER = 'user-1';
const PHONE = Uuid.fromString('aaaaaaaa-1111-4111-8111-111111111111');
const LAPTOP = Uuid.fromString('bbbbbbbb-2222-4222-8222-222222222222');
const TORTILLA = '3f2b6c1e-8a4d-4c2e-9b1a-0d5e7f6a8b11';
const OTHER_TORTILLA = '7a9c2d4e-1b3f-4e5a-8c6d-2f4a6b8c0d22';
const NOW = 1_800_000_000_000;

const stamp = (time: number, device = PHONE) =>
  new Hlc({ time, counter: 0, deviceId: device }).toPrimitives();

const created = (id: string, name: string, ingredients: string[], time: number, device = PHONE) =>
  changesBetween(new Map(), snapshotOfDishes([{ id, name, ingredients }]), stamp(time, device));

describe('PushChangesUseCase', () => {
  let fields: InMemoryFields;
  let push: PushChangesUseCase;
  let pull: PullChangesQuery;

  // What the user sees of the fields of their family, a family of one here.
  const storeOf = async () => personalStore(FieldStore.of(await fields.findAll(USER)), USER);

  beforeEach(() => {
    fields = new InMemoryFields();
    const families = new InMemoryFamilies(fields);
    push = new PushChangesUseCase(fields, families, new ImmediateUnitOfWork(), new FixedClock(NOW));
    pull = new PullChangesQuery(fields, families, 3);
  });

  test('keeps the changes of a device', async () => {
    const changes = created(TORTILLA, 'Tortilla', ['huevos', 'patatas'], NOW - 1000);

    const { results, serverTime } = await push.execute({ userId: USER, changes });

    assert.ok(results.every(result => result.status === 'accepted'));
    assert.equal(serverTime, NOW);
    assert.deepEqual(dishesFrom(await storeOf()), [
      { id: TORTILLA, name: 'Tortilla', ingredients: ['huevos', 'patatas'] },
    ]);
  });

  test('is harmless when the same changes come again', async () => {
    const changes = created(TORTILLA, 'Tortilla', ['huevos'], NOW - 1000);

    await push.execute({ userId: USER, changes });
    const before = await fields.findAll(USER);
    const { results } = await push.execute({ userId: USER, changes });

    assert.ok(results.every(result => result.status === 'superseded'));
    assert.deepEqual(await fields.findAll(USER), before);
  });

  test('keeps only the latest change of a field', async () => {
    await push.execute({ userId: USER, changes: created(TORTILLA, 'Tortilla', [], NOW - 500) });

    const { results } = await push.execute({
      userId: USER,
      changes: [
        {
          record: `dish/${TORTILLA}`,
          field: 'name',
          value: 'Tortilla vieja',
          hlc: stamp(NOW - 900, LAPTOP),
        },
      ],
    });

    assert.deepEqual(results, [{ status: 'superseded' }]);
    assert.equal((await storeOf()).value(`dish/${TORTILLA}`, 'name'), 'Tortilla');
  });

  test('rejects what the domain does not allow, and keeps the rest', async () => {
    const hlc = stamp(NOW - 1000);
    const invalid: FieldChange[] = [
      { record: `dish/${TORTILLA}`, field: 'name', value: '   ', hlc },
      {
        record: `dish/${TORTILLA}`,
        field: 'ingredients',
        value: Array.from({ length: 31 }, (_, i) => `cosa ${i}`),
        hlc,
      },
      { record: `dish/${TORTILLA}`, field: 'mergedInto', value: OTHER_TORTILLA, hlc },
      { record: `dish/${TORTILLA}`, field: 'name', value: 7, hlc: stamp(NOW - 999) },
      { record: 'dish/not-an-id', field: 'name', value: 'Pisto', hlc },
      { record: 'day/2026-13-45', field: 'craving', value: 'queso', hlc },
      { record: 'day/2026-12-23', field: 'missing/tomate', value: 'arroz', hlc },
      { record: 'day/2026-12-23', field: 'skipped/not-an-id', value: true, hlc },
      { record: 'shopping/tomate', field: 'listed', value: 'arroz', hlc },
      { record: 'shopping/tomate', field: 'price', value: 2, hlc },
      { record: `dish/${TORTILLA}`, field: 'group', value: 'dessert', hlc },
      { record: 'day/2026-12-23', field: 'cravingGroup', value: 'dessert', hlc },
    ];
    const valid: FieldChange = { record: 'day/2026-12-23', field: 'craving', value: 'queso', hlc };
    const validGroup: FieldChange = {
      record: 'day/2026-12-23',
      field: 'cravingGroup',
      value: 'fish',
      hlc,
    };

    const { results } = await push.execute({
      userId: USER,
      changes: [...invalid, valid, validGroup],
    });

    assert.deepEqual(
      results.slice(0, invalid.length),
      invalid.map(() => ({ status: 'rejected', reason: 'invalid' })),
    );
    assert.deepEqual(results.slice(-2), [{ status: 'accepted' }, { status: 'accepted' }]);
    assert.equal(dayFrom(await storeOf(), '2026-12-23').craving, 'queso');
    assert.equal(dayFrom(await storeOf(), '2026-12-23').cravingGroup, 'fish');
  });

  test('rejects changes from a clock too far ahead', async () => {
    const { results } = await push.execute({
      userId: USER,
      changes: created(TORTILLA, 'Tortilla', [], NOW + CLOCK_TOLERANCE_IN_MS + 1),
    });

    assert.ok(
      results.every(result => result.status === 'rejected' && result.reason === 'clock-ahead'),
    );
    assert.deepEqual(await fields.findAll(USER), []);
  });

  test('merges a dish with the same name into the older one, the days following it', async () => {
    await push.execute({
      userId: USER,
      changes: created(TORTILLA, 'Tortilla', ['huevos'], NOW - 5000),
    });

    await push.execute({
      userId: USER,
      changes: [
        ...created(OTHER_TORTILLA, 'tortilla', ['patatas'], NOW - 1000, LAPTOP),
        ...changesBetween(
          new Map(),
          snapshotOfDay({
            date: '2026-12-23',
            skipped: [],
            missingIngredients: [],
            meal: { dishId: OTHER_TORTILLA, dishName: 'tortilla' },
          }),
          stamp(NOW - 1000, LAPTOP),
        ),
      ],
    });

    const store = await storeOf();
    assert.deepEqual(dishesFrom(store), [
      { id: TORTILLA, name: 'Tortilla', ingredients: ['huevos', 'patatas'] },
    ]);
    assert.deepEqual(dayFrom(store, '2026-12-23').meal, { dishId: TORTILLA, dishName: 'tortilla' });
  });

  test('lets a device pull everything in pages, merges included', async () => {
    await push.execute({
      userId: USER,
      changes: created(TORTILLA, 'Tortilla', ['huevos'], NOW - 5000),
    });
    await push.execute({
      userId: USER,
      changes: [
        ...created(OTHER_TORTILLA, 'TORTILLA', [], NOW - 1000, LAPTOP),
        ...changesBetween(
          new Map(),
          snapshotOfShoppingList({ id: 'x', items: [{ ingredient: 'tomates', bought: false }] }),
          stamp(NOW - 1000, LAPTOP),
        ),
      ],
    });

    const pulled = new FieldStore();
    let since = 0;
    let pages = 0;
    let ids: { recipeBookId: string; shoppingListId: string } | undefined;

    for (let hasMore = true; hasMore; pages++) {
      const page = await pull.execute({ userId: USER, since });

      for (const change of page.changes) {
        pulled.apply(change);
      }
      ({ cursor: since, hasMore } = page);
      ids = { recipeBookId: page.recipeBookId, shoppingListId: page.shoppingListId };
    }

    assert.ok(pages > 1);
    assert.deepEqual(pulled.changes(), (await storeOf()).changes());
    assert.deepEqual(
      dishesFrom(pulled).map(({ id }) => id),
      [TORTILLA],
    );
    assert.deepEqual(ids, {
      recipeBookId: fields.accounts.get(USER)?.recipeBookId,
      shoppingListId: fields.accounts.get(USER)?.shoppingListId,
    });
    assert.deepEqual((await pull.execute({ userId: USER, since })).changes, []);
  });
});
