import { ValueObject } from '@meal-today/domain-driven-design-domain';

import { InvalidDishGroupException } from '../exceptions/invalid-dish-group.exception';

/** The kinds of dish, fixed so that every device and language agrees; each shows its own name. */
export const DISH_GROUPS = ['spoon', 'pasta-rice', 'meat', 'fish', 'eggs-veg', 'quick'] as const;

export type DishGroupKey = (typeof DISH_GROUPS)[number];

export class DishGroup extends ValueObject<{ key: DishGroupKey }> {
  static fromString(key: string): DishGroup {
    if (!isDishGroupKey(key)) {
      throw new InvalidDishGroupException(key);
    }

    return new DishGroup({ key });
  }

  static all(): DishGroup[] {
    return DISH_GROUPS.map(key => new DishGroup({ key }));
  }

  isSameAs(other: DishGroup): boolean {
    return this.key === other.key;
  }

  get key(): DishGroupKey {
    return this.props.key;
  }

  toPrimitives(): DishGroupKey {
    return this.props.key;
  }
}

export function isDishGroupKey(key: string): key is DishGroupKey {
  return (DISH_GROUPS as readonly string[]).includes(key);
}
