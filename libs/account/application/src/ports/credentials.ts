import type { NewPassword } from '@meal-today/account-domain';
import type { Nullish } from '@meal-today/custom-types';
import type { UserId } from '@meal-today/shared-kernel';

export abstract class Credentials {
  abstract findUserId(username: string): Promise<Nullish<UserId>>;
  abstract replacePassword(userId: UserId, password: NewPassword): Promise<void>;
}
