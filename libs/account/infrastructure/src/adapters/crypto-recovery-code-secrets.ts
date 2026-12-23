import { createHash, randomBytes } from 'node:crypto';

import { RecoveryCodeSecrets } from '@meal-today/account-application';
import { RECOVERY_CODE_BYTES, RecoveryCode } from '@meal-today/account-domain';

export class CryptoRecoveryCodeSecrets extends RecoveryCodeSecrets {
  generate(): RecoveryCode {
    return RecoveryCode.fromRandomBytes(randomBytes(RECOVERY_CODE_BYTES));
  }

  hash(code: RecoveryCode): string {
    return createHash('sha256').update(code.value).digest('hex');
  }
}
