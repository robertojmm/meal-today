import type { Nullish } from '@meal-today/custom-types';

import type { Day } from '../entities/day.aggregate';
import type { DishId } from '../value-objects/dish-id.value-object';
import type { MealDay } from '../value-objects/meal-day.value-object';

/** The meals chosen for each day, newest first: eaten on the days gone by, planned on those to come. */
export class MealHistory {
  readonly days: readonly Day[];

  constructor(days: readonly Day[]) {
    this.days = days
      .filter(day => day.meal)
      .sort((a, b) => b.date.toPrimitives().localeCompare(a.date.toPrimitives()));
  }

  lastEatenBefore(id: DishId, today: MealDay): Nullish<MealDay> {
    return this.days.find(day => day.date.isBefore(today) && day.meal?.dishId.isEqualTo(id))?.date;
  }

  /** How many days ago the dish was last eaten, not counting today, or nothing if it never was. */
  daysSinceEaten(id: DishId, today: MealDay): Nullish<number> {
    return this.lastEatenBefore(id, today)?.daysUntil(today);
  }

  /** How far the closest other day with the dish is, before or after, or nothing if there is none. */
  daysToNearest(id: DishId, date: MealDay): Nullish<number> {
    const distances = this.days
      .filter(day => !day.date.isEqualTo(date) && day.meal?.dishId.isEqualTo(id))
      .map(day => Math.abs(day.date.daysUntil(date)));

    return distances.length > 0 ? Math.min(...distances) : undefined;
  }
}
