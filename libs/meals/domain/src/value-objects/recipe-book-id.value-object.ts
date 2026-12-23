import { Uuid } from '@meal-today/domain-driven-design-domain';

export class RecipeBookId extends Uuid {
  declare protected readonly brand: 'recipe-book-id';

  static override generate(): RecipeBookId {
    return new RecipeBookId({ value: Uuid.generate().toPrimitives() });
  }

  static override fromString(value: string): RecipeBookId {
    return new RecipeBookId({ value: Uuid.fromString(value).toPrimitives() });
  }
}
