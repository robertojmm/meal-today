import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { BannedDishException } from '../exceptions/banned-dish.exception';
import { DishGroup } from '../value-objects/dish-group.value-object';
import { Ingredient } from '../value-objects/ingredient.value-object';
import { MealDay } from '../value-objects/meal-day.value-object';
import { Day } from './day.aggregate';
import { Dish } from './dish.entity';

const today = () => new Day(MealDay.fromString('2026-12-23'));
const omelette = Dish.create('Tortilla', ['huevos', 'patatas']);
const salad = Dish.create('Ensalada', ['lechuga']);

describe('Day', () => {
  test('allows every dish that is not banned, to begin with', () => {
    assert.ok(today().allows(omelette));
    assert.equal(today().allows(omelette.banned(new Date())), false);
  });

  test('skips a dish until it is unskipped', () => {
    const day = today().skipping(omelette.id).skipping(omelette.id);

    assert.equal(day.allows(omelette), false);
    assert.ok(day.allows(salad));
    assert.equal(day.skipped.length, 1);
    assert.ok(day.unskipping(omelette.id).allows(omelette));
    assert.ok(day.forgettingSkips().allows(omelette));
  });

  test('rules out every dish that needs a missing ingredient', () => {
    const day = today().missing(Ingredient.fromName('Huevo'));

    assert.equal(day.allows(omelette), false);
    assert.ok(day.allows(salad));
    assert.ok(day.isMissing(Ingredient.fromName('huevos')));
    assert.ok(day.notMissing(Ingredient.fromName('huevos')).allows(omelette));
    assert.ok(day.forgettingMissingIngredients().allows(omelette));
  });

  test('chooses the meal, which keeps the name of its dish', () => {
    const day = today().skipping(omelette.id).choosing(omelette);

    assert.ok(day.meal?.dishId.isEqualTo(omelette.id));
    assert.equal(day.meal?.dishName, 'Tortilla');
    assert.equal(day.hasSkipped(omelette.id), false);
  });

  test('replaces the meal when another is chosen, or forgets it', () => {
    const day = today().choosing(omelette).choosing(salad);

    assert.equal(day.meal?.dishName, 'Ensalada');
    assert.equal(day.withoutMeal().meal, undefined);
  });

  test('cannot choose a banned dish', () => {
    assert.throws(() => today().choosing(omelette.banned(new Date())), BannedDishException);
  });

  test('craves an ingredient, which stops it being missing', () => {
    const eggs = Ingredient.fromName('huevos');
    const day = today().missing(eggs).cravingFor(Ingredient.fromName('Huevo'));

    assert.ok(day.suits(omelette));
    assert.equal(day.suits(salad), false);
    assert.equal(day.isMissing(eggs), false);
    assert.ok(day.withoutCraving().suits(salad));
    assert.ok(today().suits(salad));
  });

  test('goes to primitives and back', () => {
    const day = today().skipping(salad.id).missing(Ingredient.fromName('Leche')).choosing(omelette);
    const primitives = day.toPrimitives();

    assert.deepEqual(primitives, {
      date: '2026-12-23',
      skipped: [salad.id.toPrimitives()],
      missingIngredients: ['Leche'],
      meal: { dishId: omelette.id.toPrimitives(), dishName: 'Tortilla' },
    });
    assert.deepEqual(Day.fromPrimitives(primitives).toPrimitives(), primitives);
    assert.equal('meal' in today().toPrimitives(), false);

    const craving = today().cravingFor(Ingredient.fromName('Queso')).toPrimitives();

    assert.equal(craving.craving, 'Queso');

    const both = today()
      .cravingForGroup(DishGroup.fromString('fish'))
      .cravingFor(Ingredient.fromName('limón'))
      .toPrimitives();

    assert.equal(both.cravingGroup, 'fish');
    assert.deepEqual(Day.fromPrimitives(both).toPrimitives(), both);
    assert.deepEqual(Day.fromPrimitives(craving).toPrimitives(), craving);
  });
});
