import type { Nullish } from '@meal-today/custom-types';

import type { Day } from '../entities/day.aggregate';
import type { DishId } from '../value-objects/dish-id.value-object';
import type { MealDay } from '../value-objects/meal-day.value-object';

/** The meals chosen on past days, newest first. */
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
}
