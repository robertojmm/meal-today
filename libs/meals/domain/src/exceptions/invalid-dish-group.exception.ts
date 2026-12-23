import { DomainException } from '@meal-today/domain-driven-design-domain';

export class InvalidDishGroupException extends DomainException {
  constructor(key: string) {
    super(`Invalid dish group: '${key}'`);
  }
}
