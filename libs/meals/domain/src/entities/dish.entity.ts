import type { Nullish } from '@meal-today/custom-types';
import { Entity } from '@meal-today/domain-driven-design-domain';

import { TooManyIngredientsException } from '../exceptions/too-many-ingredients.exception';
import { DishGroup } from '../value-objects/dish-group.value-object';
import { DishId } from '../value-objects/dish-id.value-object';
import { DishName } from '../value-objects/dish-name.value-object';
import { Ingredient, uniqueIngredients } from '../value-objects/ingredient.value-object';

export const MAX_INGREDIENTS = 30;

export interface DishPrimitives {
  id: string;
  name: string;
  ingredients: string[];
  bannedAt?: Nullish<string>;
  group?: Nullish<string>;
}

export class Dish extends Entity<DishId> {
  readonly ingredients: readonly Ingredient[];

  constructor(
    id: DishId,
    readonly name: DishName,
    ingredients: readonly Ingredient[] = [],
    readonly bannedAt?: Nullish<Date>,
    readonly group?: Nullish<DishGroup>,
  ) {
    super(id);

    this.ingredients = uniqueIngredients(ingredients);

    if (this.ingredients.length > MAX_INGREDIENTS) {
      throw new TooManyIngredientsException(this.ingredients.length, MAX_INGREDIENTS);
    }
  }

  static create(name: string, ingredients: readonly string[] = [], group?: Nullish<string>): Dish {
    return new Dish(
      DishId.generate(),
      DishName.fromString(name),
      ingredients.map(Ingredient.fromName),
      undefined,
      group ? DishGroup.fromString(group) : undefined,
    );
  }

  static fromPrimitives({ id, name, ingredients, bannedAt, group }: DishPrimitives): Dish {
    return new Dish(
      DishId.fromString(id),
      DishName.fromString(name),
      ingredients.map(Ingredient.fromName),
      bannedAt ? new Date(bannedAt) : undefined,
      group ? DishGroup.fromString(group) : undefined,
    );
  }

  get isBanned(): boolean {
    return Boolean(this.bannedAt);
  }

  needs(ingredient: Ingredient): boolean {
    return this.ingredients.some(each => each.isSameAs(ingredient));
  }

  needsAnyOf(ingredients: readonly Ingredient[]): boolean {
    return ingredients.some(ingredient => this.needs(ingredient));
  }

  /** Whether the dish is of that kind; a dish with no group is of none. */
  isIn(group: DishGroup): boolean {
    return this.group?.isSameAs(group) ?? false;
  }

  renamed(name: DishName): Dish {
    return new Dish(this.id, name, this.ingredients, this.bannedAt, this.group);
  }

  withIngredients(ingredients: readonly Ingredient[]): Dish {
    return new Dish(this.id, this.name, ingredients, this.bannedAt, this.group);
  }

  inGroup(group: Nullish<DishGroup>): Dish {
    return new Dish(this.id, this.name, this.ingredients, this.bannedAt, group);
  }

  banned(at: Date): Dish {
    return this.isBanned ? this : new Dish(this.id, this.name, this.ingredients, at, this.group);
  }

  unbanned(): Dish {
    return new Dish(this.id, this.name, this.ingredients, undefined, this.group);
  }

  toPrimitives(): DishPrimitives {
    return {
      id: this.id.toPrimitives(),
      name: this.name.toPrimitives(),
      ingredients: this.ingredients.map(ingredient => ingredient.toPrimitives()),
      ...(this.bannedAt && { bannedAt: this.bannedAt.toISOString() }),
      ...(this.group && { group: this.group.toPrimitives() }),
    };
  }
}
