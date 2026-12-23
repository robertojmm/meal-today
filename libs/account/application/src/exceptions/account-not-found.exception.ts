import { NotFoundException } from '@meal-today/domain-driven-design-application';

export class AccountNotFoundException extends NotFoundException {
  constructor(userId: string) {
    super('Account', userId);
  }
}
