import 'fake-indexeddb/auto';

import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { Dish, Ingredient, MealDay } from '@meal-today/meals-domain';

import { MealsDatabase } from './meals-database';
import { MealsStore } from './meals-store';

let databases = 0;
const newStore = () => {
  const database = new MealsDatabase(`test-${++databases}`);

  return { database, store: new MealsStore(database) };
};
const PICKED = [
  { name: 'Tortilla', ingredients: ['huevos', 'patatas'] },
  { name: 'Ensalada', ingredients: ['lechuga', 'Huevo'] },
];
const TODAY = MealDay.fromString('2026-12-23');

describe('MealsStore', () => {
  test('starts empty, and adds the dishes picked but those it already has', async () => {
    const { store } = newStore();

    await store.start();
    assert.equal(await store.isWelcomed(), false);
    assert.equal((await store.recipeBook()).dishes.length, 0);

    const omelette = Dish.create('TORTILLA', ['huevos']);
    await store.changeRecipeBook(omelette.id, book => book.withDish(omelette));
    const added = await store.addDishes(PICKED);
    const book = await store.recipeBook();

    assert.equal(added, 1);
    assert.deepEqual(book.dishes.map(dish => dish.name.value).sort(), ['Ensalada', 'TORTILLA']);
    // One egg, whichever way it was written.
    assert.equal(book.ingredients.length, 2);
    assert.equal(await store.isWelcomed(), true);
  });

  test('keeps the kind of the dishes picked, and gives one once to the older dishes', async () => {
    const { store } = newStore();
    const old = Dish.create('Tortilla de patatas', ['huevos']);
    const mine = Dish.create('Sopa de mi abuela');

    await store.addDishes([{ name: 'Merluza', ingredients: [], group: 'fish' }]);
    for (const dish of [old, mine]) {
      await store.changeRecipeBook(dish.id, book => book.withDish(dish));
    }
    const groupOf = (key: string) => (key === old.name.key ? 'eggs-veg' : undefined);
    await store.fillGroups(groupOf);

    const kinds = async () =>
      Object.fromEntries((await store.recipeBook()).dishes.map(d => [d.name.value, d.group?.key]));
    assert.deepEqual(await kinds(), {
      Merluza: 'fish',
      'Tortilla de patatas': 'eggs-veg',
      'Sopa de mi abuela': undefined,
    });

    await store.changeRecipeBook(old.id, book =>
      book.withDish(book.get(old.id).inGroup(undefined)),
    );
    await store.fillGroups(groupOf);
    assert.equal((await kinds())['Tortilla de patatas'], undefined);
  });

  test('the first launch is over once skipped, or if there were dishes already', async () => {
    const skipped = newStore().store;
    const used = newStore().store;
    const omelette = Dish.create('Tortilla');

    await skipped.welcome();
    await used.changeRecipeBook(omelette.id, book => book.withDish(omelette));

    assert.equal(await skipped.isWelcomed(), true);
    assert.equal(await used.isWelcomed(), true);
  });

  test('forgets everything, for whoever uses the device next', async () => {
    const { database, store } = newStore();

    await store.addDishes(PICKED);
    await store.saveShoppingList((await store.shoppingList()).adding(Ingredient.fromName('leche')));
    await store.forget();

    for (const table of database.everything) {
      assert.equal(await table.count(), 0, table.name);
    }
    assert.equal(await store.isWelcomed(), false);
  });

  test('keeps the same recipe book, and writes only the dish that changed', async () => {
    const { database, store } = newStore();
    const omelette = Dish.create('Tortilla', ['huevos']);
    const first = await store.changeRecipeBook(omelette.id, book => book.withDish(omelette));
    const banned = await store.changeRecipeBook(omelette.id, book =>
      book.withDish(book.get(omelette.id).banned(new Date())),
    );

    assert.ok((await store.recipeBook()).isEqualTo(first));
    assert.ok(banned.get(omelette.id).isBanned);
    assert.equal(await database.dishes.count(), 1);

    await store.changeRecipeBook(omelette.id, book => book.withoutDish(omelette.id));

    assert.equal(await database.dishes.count(), 0);
  });

  test('refuses a change that breaks the recipe book, and saves nothing', async () => {
    const { database, store } = newStore();
    const omelette = Dish.create('Tortilla');
    const again = Dish.create('tortilla');

    await store.changeRecipeBook(omelette.id, book => book.withDish(omelette));
    await assert.rejects(store.changeRecipeBook(again.id, book => book.withDish(again)));

    assert.equal(await database.dishes.count(), 1);
  });

  test('keeps each day, and the history of what was eaten', async () => {
    const { store } = newStore();
    const omelette = Dish.create('Tortilla', ['huevos']);
    const day = (await store.day(TODAY))
      .missing(Ingredient.fromName('leche'))
      .cravingFor(Ingredient.fromName('huevos'))
      .choosing(omelette);

    await store.saveDay(day);
    await store.saveDay((await store.day(TODAY.plusDays(-1))).skipping(omelette.id));

    assert.deepEqual((await store.day(TODAY)).toPrimitives(), day.toPrimitives());
    assert.deepEqual(
      (await store.history()).days.map(each => each.date.toPrimitives()),
      ['2026-12-23'],
    );
  });

  test('keeps the shopping list', async () => {
    const { store } = newStore();
    const list = (await store.shoppingList()).adding(Ingredient.fromName('leche'));

    await store.saveShoppingList(list);

    assert.ok((await store.shoppingList()).isEqualTo(list));
    assert.deepEqual((await store.shoppingList()).toPrimitives(), list.toPrimitives());
  });
});
