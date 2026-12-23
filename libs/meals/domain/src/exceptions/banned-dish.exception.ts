import { DomainException } from '@meal-today/domain-driven-design-domain';

export class BannedDishException extends DomainException {
  constructor(name: string) {
    super(`'${name}' is banned, so it cannot be today's meal`);
  }
}
