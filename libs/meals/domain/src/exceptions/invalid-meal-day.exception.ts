import { DomainException } from '@meal-today/domain-driven-design-domain';

export class InvalidMealDayException extends DomainException {
  constructor(value: string) {
    super(`Invalid day: '${value}'`);
  }
}
