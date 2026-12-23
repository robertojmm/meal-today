import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { InvalidDishNameException } from '../exceptions/invalid-dish-name.exception';
import { InvalidIngredientException } from '../exceptions/invalid-ingredient.exception';
import { InvalidMealDayException } from '../exceptions/invalid-meal-day.exception';
import { DishName, MAX_DISH_NAME_LENGTH } from './dish-name.value-object';
import { Ingredient, MAX_INGREDIENT_LENGTH, uniqueIngredients } from './ingredient.value-object';
import { MealDay } from './meal-day.value-object';

describe('DishName', () => {
  test('keeps the name as typed, tidied', () => {
    const name = DishName.fromString('  Lentejas   con chorizo ');

    assert.equal(name.value, 'Lentejas con chorizo');
    assert.ok(name.isSameAs(DishName.fromString('LENTEJA CON CHORIZO')));
  });

  test('cannot be empty or too long', () => {
    assert.throws(() => DishName.fromString('   '), InvalidDishNameException);
    assert.throws(
      () => DishName.fromString('a'.repeat(MAX_DISH_NAME_LENGTH + 1)),
      InvalidDishNameException,
    );
    assert.ok(DishName.fromString('a'.repeat(MAX_DISH_NAME_LENGTH)));
  });
});

describe('Ingredient', () => {
  test('is the same whatever its case, accents or plural', () => {
    assert.ok(Ingredient.fromName('Tomates').isSameAs(Ingredient.fromName('tomate')));
    assert.ok(Ingredient.fromName('Limón').isSameAs(Ingredient.fromName('limones')));
    assert.equal(Ingredient.fromName(' Tomates ').name, 'Tomates');
  });

  test('cannot be empty or too long', () => {
    assert.throws(() => Ingredient.fromName(''), InvalidIngredientException);
    assert.throws(
      () => Ingredient.fromName('a'.repeat(MAX_INGREDIENT_LENGTH + 1)),
      InvalidIngredientException,
    );
  });

  test('keeps the first of those that are the same', () => {
    const unique = uniqueIngredients(['Ajo', 'cebolla', 'ajos'].map(Ingredient.fromName));

    assert.deepEqual(
      unique.map(each => each.name),
      ['Ajo', 'cebolla'],
    );
  });
});

describe('MealDay', () => {
  test('is a calendar date', () => {
    assert.equal(MealDay.fromString('2026-12-23').toPrimitives(), '2026-12-23');

    for (const wrong of ['2026-02-30', '2026-13-01', '23/12/2026', '2026-1-1', '']) {
      assert.throws(() => MealDay.fromString(wrong), InvalidMealDayException, wrong);
    }
  });

  test('changes at midnight where the user is', () => {
    const madrid = 'Europe/Madrid';

    assert.equal(MealDay.of(new Date('2026-12-23T22:59:00Z'), madrid).toPrimitives(), '2026-12-23');
    assert.equal(MealDay.of(new Date('2026-12-23T23:30:00Z'), madrid).toPrimitives(), '2026-12-24');
    assert.equal(
      MealDay.of(new Date('2026-12-24T03:00:00Z'), 'America/Mexico_City').toPrimitives(),
      '2026-12-23',
    );
  });

  test('counts the days between two dates, across months and years', () => {
    const day = MealDay.fromString('2026-12-30');

    assert.equal(day.daysUntil(MealDay.fromString('2027-01-02')), 3);
    assert.equal(day.plusDays(3).toPrimitives(), '2027-01-02');
    assert.equal(day.plusDays(-30).toPrimitives(), '2026-11-30');
    assert.ok(day.isBefore(MealDay.fromString('2027-01-01')));
    assert.ok(day.isEqualTo(MealDay.fromString('2026-12-30')));
  });

  test('is not fooled by the change to summer time', () => {
    assert.equal(MealDay.fromString('2026-03-28').daysUntil(MealDay.fromString('2026-03-30')), 2);
  });
});
