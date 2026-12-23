import type { Avatar } from '@meal-today/account-domain';
import type { Nullish } from '@meal-today/custom-types';
import type { UserId } from '@meal-today/shared-kernel';

export abstract class ProfileRepository {
  abstract findAvatar(userId: UserId): Promise<Nullish<Avatar>>;
  abstract saveAvatar(userId: UserId, avatar: Avatar): Promise<void>;
}
