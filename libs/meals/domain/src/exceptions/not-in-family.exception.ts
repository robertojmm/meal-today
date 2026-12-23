import { DomainException } from '@meal-today/domain-driven-design-domain';

export class NotInFamilyException extends DomainException {
  constructor() {
    super('Only members of a family can do this');
  }
}
