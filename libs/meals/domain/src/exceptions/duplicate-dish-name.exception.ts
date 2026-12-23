import { DomainException } from '@meal-today/domain-driven-design-domain';

export class DuplicateDishNameException extends DomainException {
  constructor(name: string) {
    super(`There is already a dish called '${name}'`);
  }
}
