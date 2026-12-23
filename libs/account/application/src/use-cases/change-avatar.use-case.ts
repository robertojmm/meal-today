import { Avatar } from '@meal-today/account-domain';
import { UseCase } from '@meal-today/domain-driven-design-application';
import { UserId } from '@meal-today/shared-kernel';

import type { ProfileRepository } from '../ports/profile.repository';
import type { ProfileView } from '../queries/get-profile.query';

export interface ChangeAvatarInput {
  userId: string;
  style: string;
  seed: string;
}

export class ChangeAvatarUseCase extends UseCase<ChangeAvatarInput, ProfileView> {
  constructor(private readonly profiles: ProfileRepository) {
    super();
  }

  async execute({ userId, style, seed }: ChangeAvatarInput): Promise<ProfileView> {
    const avatar = Avatar.create(style, seed);

    await this.profiles.saveAvatar(UserId.fromString(userId), avatar);

    return { avatar: avatar.toPrimitives() };
  }
}
