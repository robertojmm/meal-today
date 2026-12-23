import { DomainException } from '@meal-today/domain-driven-design-domain';

export class AlreadyInFamilyException extends DomainException {
  constructor() {
    super('You are already in this family');
  }
}
