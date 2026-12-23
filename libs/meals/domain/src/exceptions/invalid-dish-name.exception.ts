import { DomainException } from '@meal-today/domain-driven-design-domain';

export class InvalidDishNameException extends DomainException {
  constructor(name: string) {
    super(`Invalid dish name: '${name}'`);
  }
}
