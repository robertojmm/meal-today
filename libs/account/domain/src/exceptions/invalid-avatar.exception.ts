import { DomainException } from '@meal-today/domain-driven-design-domain';

export class InvalidAvatarException extends DomainException {
  constructor(reason: string) {
    super(`Invalid avatar: ${reason}`);
  }
}
