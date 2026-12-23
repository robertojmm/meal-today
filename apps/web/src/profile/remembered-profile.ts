import {
  AVATAR_SEED_PATTERN,
  type AvatarPrimitives,
  isAvatarStyle,
} from '@meal-today/account-domain';

const keyOf = (userId: string) => `meal-today:profile:${userId}`;

export interface Profile {
  avatar: AvatarPrimitives;
}

/** Kept on the device, so that the face shows at once, and offline. */
export function rememberProfile(
  storage: Pick<Storage, 'setItem'>,
  userId: string,
  profile: Profile,
) {
  storage.setItem(keyOf(userId), JSON.stringify({ avatar: profile.avatar }));
}

export function readRememberedProfile(
  storage: Pick<Storage, 'getItem'>,
  userId: string,
): Profile | undefined {
  try {
    const { style, seed } = JSON.parse(storage.getItem(keyOf(userId)) ?? 'null')?.avatar ?? {};

    return isAvatarStyle(style) && typeof seed === 'string' && AVATAR_SEED_PATTERN.test(seed)
      ? { avatar: { style, seed } }
      : undefined;
  } catch {
    return undefined;
  }
}

export function forgetProfile(storage: Pick<Storage, 'removeItem'>, userId: string): void {
  storage.removeItem(keyOf(userId));
}
