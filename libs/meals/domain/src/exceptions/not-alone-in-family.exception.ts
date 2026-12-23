import { DomainException } from '@meal-today/domain-driven-design-domain';

export class NotAloneInFamilyException extends DomainException {
  constructor() {
    super('To join another family, leave yours first');
  }
}
