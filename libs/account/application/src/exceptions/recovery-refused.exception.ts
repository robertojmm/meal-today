import { UnauthorizedException } from '@meal-today/domain-driven-design-application';

export class RecoveryRefusedException extends UnauthorizedException {
  constructor() {
    super('That recovery code does not open that account');
  }
}
