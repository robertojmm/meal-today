import { Uuid } from '@meal-today/domain-driven-design-domain';

export class ShoppingListId extends Uuid {
  declare protected readonly brand: 'shopping-list-id';

  static override generate(): ShoppingListId {
    return new ShoppingListId({ value: Uuid.generate().toPrimitives() });
  }

  static override fromString(value: string): ShoppingListId {
    return new ShoppingListId({ value: Uuid.fromString(value).toPrimitives() });
  }
}
