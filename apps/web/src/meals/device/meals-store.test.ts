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
const PACK = [
  { name: 'Tortilla', ingredients: ['huevos', 'patatas'] },
  { name: 'Ensalada', ingredients: ['lechuga', 'Huevo'] },
];
const TODAY = MealDay.fromString('2026-12-23');

describe('MealsStore', () => {
  test('fills the recipe book with the starter pack on the first launch only', async () => {
    const { store } = newStore();

    await store.start(PACK);
    const book = await store.recipeBook();

    assert.deepEqual(book.dishes.map(dish => dish.name.value).sort(), ['Ensalada', 'Tortilla']);
    assert.deepEqual(book.ingredients.map(ingredient => ingredient.name).sort(), [
      'huevos',
      'lechuga',
      'patatas',
    ]);

    for (const dish of book.dishes) {
      await store.changeRecipeBook(dish.id, current => current.withoutDish(dish.id));
    }
    await store.start(PACK);

    assert.equal((await store.recipeBook()).dishes.length, 0);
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
