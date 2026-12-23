import { DomainException } from '@meal-today/domain-driven-design-domain';

export class InvalidIngredientException extends DomainException {
  constructor(name: string) {
    super(`Invalid ingredient: '${name}'`);
  }
}
