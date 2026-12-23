import { DomainException } from '@meal-today/domain-driven-design-domain';

export class TooManyIngredientsException extends DomainException {
  constructor(count: number, max: number) {
    super(`A dish can have up to ${max} ingredients, not ${count}`);
  }
}
