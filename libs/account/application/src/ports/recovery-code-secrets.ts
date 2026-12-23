import type { RecoveryCode } from '@meal-today/account-domain';

export abstract class RecoveryCodeSecrets {
  abstract generate(): RecoveryCode;
  abstract hash(code: RecoveryCode): string;
}
