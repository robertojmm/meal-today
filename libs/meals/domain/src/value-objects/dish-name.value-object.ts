import { ValueObject } from '@meal-today/domain-driven-design-domain';

import { InvalidDishNameException } from '../exceptions/invalid-dish-name.exception';
import { tidyText, toMatchingKey } from '../services/matching-key';

export const MAX_DISH_NAME_LENGTH = 80;

export class DishName extends ValueObject<{ value: string; key: string }> {
  static fromString(text: string): DishName {
    const value = tidyText(text);

    if (value.length === 0 || value.length > MAX_DISH_NAME_LENGTH) {
      throw new InvalidDishNameException(text);
    }

    return new DishName({ value, key: toMatchingKey(value) });
  }

  get value(): string {
    return this.props.value;
  }

  get key(): string {
    return this.props.key;
  }

  isSameAs(other: DishName): boolean {
    return this.key === other.key;
  }

  toPrimitives(): string {
    return this.props.value;
  }
}
