import type { Nullish } from '@meal-today/custom-types';
import { AggregateRoot } from '@meal-today/domain-driven-design-domain';

import { DishNotFoundException } from '../exceptions/dish-not-found.exception';
import { DuplicateDishNameException } from '../exceptions/duplicate-dish-name.exception';
import type { DishId } from '../value-objects/dish-id.value-object';
import { type Ingredient, uniqueIngredients } from '../value-objects/ingredient.value-object';
import type { RecipeBookId } from '../value-objects/recipe-book-id.value-object';
import type { Dish } from './dish.entity';

/**
 * The dishes of one user, and the aggregate that holds them: names are unique, and each ingredient is
 * shown as it was first typed. It is loaded whole to be changed, as its rules look at every dish.
 */
export class RecipeBook extends AggregateRoot<RecipeBookId> {
  constructor(
    id: RecipeBookId,
    readonly dishes: readonly Dish[] = [],
  ) {
    super(id);

    const keys = new Set<string>();

    for (const dish of dishes) {
      if (keys.has(dish.name.key)) {
        throw new DuplicateDishNameException(dish.name.value);
      }
      keys.add(dish.name.key);
    }
  }

  get ingredients(): Ingredient[] {
    return uniqueIngredients(this.dishes.flatMap(dish => dish.ingredients));
  }

  get available(): Dish[] {
    return this.dishes.filter(dish => !dish.isBanned);
  }

  get banned(): Dish[] {
    return this.dishes.filter(dish => dish.isBanned);
  }

  find(id: DishId): Nullish<Dish> {
    return this.dishes.find(dish => dish.id.isEqualTo(id));
  }

  get(id: DishId): Dish {
    const dish = this.find(id);

    if (!dish) {
      throw new DishNotFoundException(id.toPrimitives());
    }

    return dish;
  }

  /** Adds the dish, or replaces the one with its id, using the names of the ingredients already in the book. */
  withDish(dish: Dish): RecipeBook {
    const others = this.dishes.filter(each => !each.id.isEqualTo(dish.id));
    const known = new Map(
      uniqueIngredients(others.flatMap(each => each.ingredients)).map(each => [each.key, each]),
    );
    const saved = dish.withIngredients(
      dish.ingredients.map(ingredient => known.get(ingredient.key) ?? ingredient),
    );
    const index = this.dishes.findIndex(each => each.id.isEqualTo(dish.id));

    return new RecipeBook(
      this.id,
      index === -1
        ? [...this.dishes, saved]
        : this.dishes.map((each, at) => (at === index ? saved : each)),
    );
  }

  withoutDish(id: DishId): RecipeBook {
    return new RecipeBook(
      this.id,
      this.dishes.filter(dish => !dish.id.isEqualTo(id)),
    );
  }
}
