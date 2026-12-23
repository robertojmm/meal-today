import type { Nullish } from '@meal-today/custom-types';
import { AggregateRoot } from '@meal-today/domain-driven-design-domain';

import { BannedDishException } from '../exceptions/banned-dish.exception';
import { DishId } from '../value-objects/dish-id.value-object';
import { Ingredient, uniqueIngredients } from '../value-objects/ingredient.value-object';
import { MealDay } from '../value-objects/meal-day.value-object';
import type { Dish } from './dish.entity';

export interface ChosenMeal {
  dishId: DishId;
  dishName: string;
}

export interface DayPrimitives {
  date: string;
  skipped: string[];
  missingIngredients: string[];
  meal?: Nullish<{ dishId: string; dishName: string }>;
}

/** What was decided on one day: skips, missing ingredients and the meal chosen. */
export class Day extends AggregateRoot<MealDay> {
  readonly skipped: readonly DishId[];
  readonly missingIngredients: readonly Ingredient[];

  constructor(
    readonly date: MealDay,
    skipped: readonly DishId[] = [],
    missingIngredients: readonly Ingredient[] = [],
    readonly meal?: Nullish<ChosenMeal>,
  ) {
    super(date);

    this.skipped = skipped.filter(
      (id, index) => skipped.findIndex(other => other.isEqualTo(id)) === index,
    );
    this.missingIngredients = uniqueIngredients(missingIngredients);
  }

  static fromPrimitives({ date, skipped, missingIngredients, meal }: DayPrimitives): Day {
    return new Day(
      MealDay.fromString(date),
      skipped.map(DishId.fromString),
      missingIngredients.map(Ingredient.fromName),
      meal && { dishId: DishId.fromString(meal.dishId), dishName: meal.dishName },
    );
  }

  hasSkipped(id: DishId): boolean {
    return this.skipped.some(each => each.isEqualTo(id));
  }

  isMissing(ingredient: Ingredient): boolean {
    return this.missingIngredients.some(each => each.isSameAs(ingredient));
  }

  /** Whether the dish can be dealt today: skips and missing ingredients both rule it out. */
  allows(dish: Dish): boolean {
    return !dish.isBanned && !this.hasSkipped(dish.id) && !dish.needsAnyOf(this.missingIngredients);
  }

  skipping(id: DishId): Day {
    return this.with({ skipped: [...this.skipped, id] });
  }

  unskipping(id: DishId): Day {
    return this.with({ skipped: this.skipped.filter(each => !each.isEqualTo(id)) });
  }

  forgettingSkips(): Day {
    return this.with({ skipped: [] });
  }

  missing(ingredient: Ingredient): Day {
    return this.with({ missingIngredients: [...this.missingIngredients, ingredient] });
  }

  notMissing(ingredient: Ingredient): Day {
    return this.with({
      missingIngredients: this.missingIngredients.filter(each => !each.isSameAs(ingredient)),
    });
  }

  forgettingMissingIngredients(): Day {
    return this.with({ missingIngredients: [] });
  }

  choosing(dish: Dish): Day {
    if (dish.isBanned) {
      throw new BannedDishException(dish.name.value);
    }

    return this.with({
      skipped: this.skipped.filter(each => !each.isEqualTo(dish.id)),
      meal: { dishId: dish.id, dishName: dish.name.value },
    });
  }

  withoutMeal(): Day {
    return this.with({ meal: undefined });
  }

  toPrimitives(): DayPrimitives {
    return {
      date: this.date.toPrimitives(),
      skipped: this.skipped.map(id => id.toPrimitives()),
      missingIngredients: this.missingIngredients.map(ingredient => ingredient.toPrimitives()),
      ...(this.meal && {
        meal: { dishId: this.meal.dishId.toPrimitives(), dishName: this.meal.dishName },
      }),
    };
  }

  private with(changes: {
    skipped?: readonly DishId[];
    missingIngredients?: readonly Ingredient[];
    meal?: Nullish<ChosenMeal>;
  }): Day {
    return new Day(
      this.date,
      changes.skipped ?? this.skipped,
      changes.missingIngredients ?? this.missingIngredients,
      'meal' in changes ? changes.meal : this.meal,
    );
  }
}
