import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { Day } from '../entities/day.aggregate';
import { Dish } from '../entities/dish.entity';
import { MealDay } from '../value-objects/meal-day.value-object';
import { MealHistory } from './meal-history';

const TODAY = MealDay.fromString('2026-12-23');
const stew = Dish.create('Cocido');
const soup = Dish.create('Sopa');
const ate = (date: string, dish: Dish) => new Day(MealDay.fromString(date)).choosing(dish);

describe('MealHistory', () => {
  const history = new MealHistory([
    ate('2026-12-10', stew),
    new Day(MealDay.fromString('2026-12-22')),
    ate('2026-12-20', stew),
    ate('2026-12-23', soup),
  ]);

  test('keeps only the days with a meal, newest first', () => {
    assert.deepEqual(
      history.days.map(day => day.date.toPrimitives()),
      ['2026-12-23', '2026-12-20', '2026-12-10'],
    );
  });

  test('tells how many days ago a dish was last eaten', () => {
    assert.equal(history.daysSinceEaten(stew.id, TODAY), 3);
    assert.equal(history.lastEatenBefore(stew.id, TODAY)?.toPrimitives(), '2026-12-20');
  });

  test('does not count today, nor dishes never eaten', () => {
    assert.equal(history.daysSinceEaten(soup.id, TODAY), undefined);
    assert.equal(history.daysSinceEaten(Dish.create('Paella').id, TODAY), undefined);
  });
});
