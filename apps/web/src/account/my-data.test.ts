import 'fake-indexeddb/auto';

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Dish, MealDay } from '@meal-today/meals-domain';

import { MealsDatabase } from '../meals/device/meals-database';
import { MealsStore } from '../meals/device/meals-store';
import { myData } from './my-data';

test('my data has the account, the face, the family and everything on the device', async () => {
  const database = new MealsDatabase('test-my-data');
  const store = new MealsStore(database);
  const omelette = Dish.create('Tortilla', ['huevos', 'patatas']);

  await store.start();
  await store.changeRecipeBook(omelette.id, book => book.withDish(omelette));
  for (const date of ['2026-12-24', '2026-12-23']) {
    const day = await store.day(MealDay.fromString(date));
    await store.saveDay(day.choosing(omelette));
  }

  const data = await myData(
    database,
    { id: 'ana-id', username: 'ana', createdAt: '2026-12-01T10:00:00.000Z' },
    {
      profile: { avatar: { style: 'lorelei', seed: 'abc' } },
      family: {
        members: [
          { userId: 'ana-id', name: 'ana', avatar: null },
          { userId: 'leo-id', name: 'leo', avatar: null },
        ],
        link: null,
      },
    },
    new Date('2026-12-24T09:00:00.000Z'),
  );

  assert.equal(data.exportedAt, '2026-12-24T09:00:00.000Z');
  assert.deepEqual(data.account, {
    id: 'ana-id',
    username: 'ana',
    createdAt: '2026-12-01T10:00:00.000Z',
  });
  assert.deepEqual(data.profile, { avatar: { style: 'lorelei', seed: 'abc' } });
  // Only who is there: their faces are theirs.
  assert.deepEqual(data.family, [
    { userId: 'ana-id', name: 'ana' },
    { userId: 'leo-id', name: 'leo' },
  ]);
  assert.deepEqual(
    data.dishes.map(dish => dish.name),
    ['Tortilla'],
  );
  assert.deepEqual(
    data.days.map(day => day.date),
    ['2026-12-23', '2026-12-24'],
  );
  // The result is plain data, ready to be written as JSON and read back.
  assert.deepEqual(JSON.parse(JSON.stringify(data)).dishes[0].name, 'Tortilla');
});
