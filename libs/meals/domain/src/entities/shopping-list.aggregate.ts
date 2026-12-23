import { AggregateRoot } from '@meal-today/domain-driven-design-domain';

import { Ingredient } from '../value-objects/ingredient.value-object';
import { ShoppingListId } from '../value-objects/shopping-list-id.value-object';

export interface ShoppingItem {
  ingredient: Ingredient;
  bought: boolean;
}

export interface ShoppingListPrimitives {
  id: string;
  items: { ingredient: string; bought: boolean }[];
}

/**
 * The ingredients to buy, filled with what was missing when deciding what to eat. An item is ticked
 * off when bought and stays, crossed out, until the bought ones are cleared.
 */
export class ShoppingList extends AggregateRoot<ShoppingListId> {
  readonly items: readonly ShoppingItem[];

  constructor(id: ShoppingListId, items: readonly ShoppingItem[] = []) {
    super(id);

    this.items = items.filter(
      (item, index) =>
        items.findIndex(other => other.ingredient.isSameAs(item.ingredient)) === index,
    );
  }

  static fromPrimitives({ id, items }: ShoppingListPrimitives): ShoppingList {
    return new ShoppingList(
      ShoppingListId.fromString(id),
      items.map(item => ({
        ingredient: Ingredient.fromName(item.ingredient),
        bought: item.bought,
      })),
    );
  }

  get toBuy(): Ingredient[] {
    return this.items.filter(item => !item.bought).map(item => item.ingredient);
  }

  has(ingredient: Ingredient): boolean {
    return this.items.some(item => item.ingredient.isSameAs(ingredient));
  }

  /** Adds the ingredient to buy; one already on the list is to buy again, even if it was ticked. */
  adding(ingredient: Ingredient): ShoppingList {
    return this.has(ingredient)
      ? this.marking(ingredient, false)
      : new ShoppingList(this.id, [...this.items, { ingredient, bought: false }]);
  }

  removing(ingredient: Ingredient): ShoppingList {
    return new ShoppingList(
      this.id,
      this.items.filter(item => !item.ingredient.isSameAs(ingredient)),
    );
  }

  ticking(ingredient: Ingredient): ShoppingList {
    return this.marking(ingredient, true);
  }

  unticking(ingredient: Ingredient): ShoppingList {
    return this.marking(ingredient, false);
  }

  clearingBought(): ShoppingList {
    return new ShoppingList(
      this.id,
      this.items.filter(item => !item.bought),
    );
  }

  toPrimitives(): ShoppingListPrimitives {
    return {
      id: this.id.toPrimitives(),
      items: this.items.map(item => ({
        ingredient: item.ingredient.toPrimitives(),
        bought: item.bought,
      })),
    };
  }

  private marking(ingredient: Ingredient, bought: boolean): ShoppingList {
    return new ShoppingList(
      this.id,
      this.items.map(item => (item.ingredient.isSameAs(ingredient) ? { ...item, bought } : item)),
    );
  }
}
