import { DomainException } from '@meal-today/domain-driven-design-domain';

export class DishNotFoundException extends DomainException {
  constructor(id: string) {
    super(`No dish with id '${id}'`);
  }
}
