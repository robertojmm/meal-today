import { Uuid } from '@meal-today/domain-driven-design-domain';

export class DishId extends Uuid {
  declare protected readonly brand: 'dish-id';

  static override generate(): DishId {
    return new DishId({ value: Uuid.generate().toPrimitives() });
  }

  static override fromString(value: string): DishId {
    return new DishId({ value: Uuid.fromString(value).toPrimitives() });
  }
}
