import { ValueObject } from '@meal-today/domain-driven-design-domain';

import { InvalidIngredientException } from '../exceptions/invalid-ingredient.exception';
import { tidyText, toMatchingKey } from '../services/matching-key';

export const MAX_INGREDIENT_LENGTH = 40;

export class Ingredient extends ValueObject<{ name: string; key: string }> {
  static fromName(text: string): Ingredient {
    const name = tidyText(text);

    if (name.length === 0 || name.length > MAX_INGREDIENT_LENGTH) {
      throw new InvalidIngredientException(text);
    }

    return new Ingredient({ name, key: toMatchingKey(name) });
  }

  get name(): string {
    return this.props.name;
  }

  get key(): string {
    return this.props.key;
  }

  isSameAs(other: Ingredient): boolean {
    return this.key === other.key;
  }

  toPrimitives(): string {
    return this.props.name;
  }
}

export function uniqueIngredients(ingredients: readonly Ingredient[]): Ingredient[] {
  const byKey = new Map<string, Ingredient>();

  for (const ingredient of ingredients) {
    if (!byKey.has(ingredient.key)) {
      byKey.set(ingredient.key, ingredient);
    }
  }

  return [...byKey.values()];
}
