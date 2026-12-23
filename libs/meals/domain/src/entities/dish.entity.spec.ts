import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { InvalidDishGroupException } from '../exceptions/invalid-dish-group.exception';
import { TooManyIngredientsException } from '../exceptions/too-many-ingredients.exception';
import { DishGroup } from '../value-objects/dish-group.value-object';
import { DishName } from '../value-objects/dish-name.value-object';
import { Ingredient } from '../value-objects/ingredient.value-object';
import { Dish, MAX_INGREDIENTS } from './dish.entity';

const BANNED_AT = new Date('2026-12-23T12:00:00Z');

describe('Dish', () => {
  test('knows which ingredients it needs', () => {
    const dish = Dish.create('Tortilla de patatas', ['Huevos', 'Patatas', 'cebolla']);

    assert.ok(dish.needs(Ingredient.fromName('huevo')));
    assert.ok(dish.needsAnyOf([Ingredient.fromName('leche'), Ingredient.fromName('Cebollas')]));
    assert.equal(dish.needs(Ingredient.fromName('chorizo')), false);
  });

  test('may have no ingredients, and then needs nothing', () => {
    const dish = Dish.create('Sobras');

    assert.deepEqual(dish.ingredients, []);
    assert.equal(dish.needsAnyOf([Ingredient.fromName('pan')]), false);
  });

  test('keeps each ingredient once', () => {
    const dish = Dish.create('Gazpacho', ['Tomate', 'tomates', 'Pepino']);

    assert.deepEqual(
      dish.ingredients.map(each => each.name),
      ['Tomate', 'Pepino'],
    );
  });

  test('has a limit of ingredients', () => {
    const many = Array.from({ length: MAX_INGREDIENTS + 1 }, (_, index) => `ingrediente ${index}`);

    assert.throws(() => Dish.create('Cocido', many), TooManyIngredientsException);
    assert.ok(Dish.create('Cocido', many.slice(1)));
  });

  test('can be banned and unbanned, keeping the rest', () => {
    const dish = Dish.create('Coliflor', ['coliflor']);
    const banned = dish.banned(BANNED_AT);

    assert.equal(dish.isBanned, false);
    assert.equal(banned.isBanned, true);
    assert.equal(banned.banned(new Date()).bannedAt, BANNED_AT);
    assert.deepEqual(banned.unbanned().toPrimitives(), dish.toPrimitives());
  });

  test('can be renamed and given other ingredients', () => {
    const dish = Dish.create('Pasta', ['pasta']);
    const changed = dish
      .renamed(DishName.fromString('Pasta carbonara'))
      .withIngredients(['pasta', 'huevo', 'panceta'].map(Ingredient.fromName));

    assert.ok(changed.isEqualTo(dish));
    assert.equal(changed.name.value, 'Pasta carbonara');
    assert.equal(changed.ingredients.length, 3);
  });

  test('may be of a kind, which it keeps through every change', () => {
    const fish = DishGroup.fromString('fish');
    const hake = Dish.create('Merluza en salsa verde', ['merluza'], 'fish');
    const changed = hake
      .renamed(DishName.fromString('Merluza'))
      .withIngredients([Ingredient.fromName('ajo')])
      .banned(BANNED_AT)
      .unbanned();

    assert.ok(changed.isIn(fish));
    assert.equal(changed.isIn(DishGroup.fromString('meat')), false);
    assert.equal(Dish.create('Sobras').isIn(fish), false);
    assert.equal(hake.inGroup(undefined).group, undefined);
    assert.equal(Dish.fromPrimitives(hake.toPrimitives()).group?.key, 'fish');
    assert.equal('group' in Dish.create('Sobras').toPrimitives(), false);
  });

  test('refuses a kind that does not exist', () => {
    assert.throws(() => Dish.create('Sobras', [], 'dessert'), InvalidDishGroupException);
  });

  test('goes to primitives and back', () => {
    const dish = Dish.create('Paella', ['arroz', 'gambas']).banned(BANNED_AT);
    const primitives = dish.toPrimitives();

    assert.deepEqual(primitives, {
      id: dish.id.toPrimitives(),
      name: 'Paella',
      ingredients: ['arroz', 'gambas'],
      bannedAt: BANNED_AT.toISOString(),
    });
    assert.deepEqual(Dish.fromPrimitives(primitives).toPrimitives(), primitives);
    assert.equal('bannedAt' in Dish.create('Paella').toPrimitives(), false);
  });
});
