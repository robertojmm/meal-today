import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MealDay } from '@meal-today/meals-domain';

import { dayName, PLANNING_DAYS, plannedDay, weekOf } from './when';

test('the week of a day goes from Monday to Sunday', () => {
  const week = (date: string) => weekOf(MealDay.fromString(date)).map(day => day.toPrimitives());

  // A Thursday, a Monday and a Sunday.
  assert.deepEqual(week('2026-12-24'), [
    '2026-12-21',
    '2026-12-22',
    '2026-12-23',
    '2026-12-24',
    '2026-12-25',
    '2026-12-26',
    '2026-12-27',
  ]);
  assert.equal(week('2026-12-21')[0], '2026-12-21');
  assert.equal(week('2026-12-27')[0], '2026-12-21');
  // Across a month and a year.
  assert.deepEqual(week('2027-01-01').slice(0, 1), ['2026-12-28']);
});

test('a day is named with its weekday first, in every language', () => {
  assert.equal(dayName('en', MealDay.fromString('2026-12-24')), 'Thursday 24');
  assert.equal(dayName('es', MealDay.fromString('2026-12-24')), 'Jueves 24');
});

test('only today and the days to come, not too far, can be planned', () => {
  const today = MealDay.fromString('2026-12-24');
  const planned = (value: string | null) => plannedDay(value, today)?.toPrimitives();

  assert.equal(planned('2026-12-24'), '2026-12-24');
  assert.equal(planned('2026-12-27'), '2026-12-27');
  assert.equal(planned(today.plusDays(PLANNING_DAYS).toPrimitives()), '2027-01-06');
  assert.equal(planned(today.plusDays(PLANNING_DAYS + 1).toPrimitives()), undefined);
  assert.equal(planned('2026-12-23'), undefined);
  assert.equal(planned('2026-13-40'), undefined);
  assert.equal(planned('mañana'), undefined);
  assert.equal(planned(null), undefined);
});

test('in a sentence, a day keeps the case of its language', () => {
  assert.equal(dayName('es', MealDay.fromString('2026-12-26'), true), 'sábado 26');
  assert.equal(dayName('en', MealDay.fromString('2026-12-26'), true), 'Saturday 26');
});
