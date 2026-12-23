import { DomainException } from '@meal-today/domain-driven-design-domain';

export class AloneInFamilyException extends DomainException {
  constructor() {
    super('Someone alone in their family has no family to leave');
  }
}
