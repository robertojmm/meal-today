import type { Nullish } from '@meal-today/custom-types';

import type { Day } from '../entities/day.aggregate';
import type { Dish } from '../entities/dish.entity';
import type { RecipeBook } from '../entities/recipe-book';
import type { MealHistory } from './meal-history';
import { seededRandom } from './seeded-random';

/** Dishes eaten, or planned, this many days away or fewer are left out unless nothing else is left. */
export const RECENT_DAYS = 2;
/** A dish eaten this many days ago, or more, is as likely as one never eaten. */
export const FULL_WEIGHT_AFTER_DAYS = 14;
export const MIN_WEIGHT = 0.1;

export type EmptyDeckReason = 'no-dishes' | 'all-banned' | 'nothing-with-craving' | 'nothing-left';

/**
 * The dishes suggested today, in the order they are dealt. Each dish gets its own random number from
 * the seed, so skipping one leaves the order of the rest as it was. A craving keeps only the dishes
 * with that ingredient, of that kind, or both.
 */
export class SuggestionDeck {
  readonly dishes: readonly Dish[];
  private readonly allowed: readonly Dish[];

  constructor(
    private readonly recipeBook: RecipeBook,
    private readonly day: Day,
    private readonly history: MealHistory,
    private readonly seed: string = day.date.toPrimitives(),
  ) {
    this.allowed = recipeBook.dishes.filter(
      dish => day.allows(dish) && !day.meal?.dishId.isEqualTo(dish.id),
    );
    const suited = this.allowed.filter(dish => day.suits(dish));
    const notRecent = suited.filter(dish => !this.isRecent(dish));

    this.dishes = this.shuffle(notRecent.length > 0 ? notRecent : suited);
  }

  next(): Nullish<Dish> {
    return this.dishes[0];
  }

  get isEmpty(): boolean {
    return this.dishes.length === 0;
  }

  get emptyReason(): Nullish<EmptyDeckReason> {
    if (!this.isEmpty) {
      return undefined;
    }
    if (this.recipeBook.dishes.length === 0) {
      return 'no-dishes';
    }
    if (this.recipeBook.available.length === 0) {
      return 'all-banned';
    }

    return this.day.hasCraving && this.allowed.length > 0 ? 'nothing-with-craving' : 'nothing-left';
  }

  weightOf(dish: Dish): number {
    const days = this.history.daysSinceEaten(dish.id, this.day.date);

    return days === undefined
      ? 1
      : Math.max(MIN_WEIGHT, Math.min(1, days / FULL_WEIGHT_AFTER_DAYS));
  }

  private isRecent(dish: Dish): boolean {
    const days = this.history.daysToNearest(dish.id, this.day.date);

    return days !== undefined && days <= RECENT_DAYS;
  }

  /** Weighted random sampling without replacement (Efraimidis and Spirakis). */
  private shuffle(dishes: readonly Dish[]): Dish[] {
    return dishes
      .map(dish => ({
        dish,
        key: seededRandom(`${this.seed}:${dish.id.toPrimitives()}`) ** (1 / this.weightOf(dish)),
      }))
      .sort(
        (a, b) => b.key - a.key || a.dish.id.toPrimitives().localeCompare(b.dish.id.toPrimitives()),
      )
      .map(({ dish }) => dish);
  }
}
