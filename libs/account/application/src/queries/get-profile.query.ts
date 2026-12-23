import { Avatar, type AvatarPrimitives } from '@meal-today/account-domain';
import { Query } from '@meal-today/domain-driven-design-application';
import { UserId } from '@meal-today/shared-kernel';

import type { ProfileRepository } from '../ports/profile.repository';

export interface GetProfileInput {
  userId: string;
}

export interface ProfileView {
  avatar: AvatarPrimitives;
}

export class GetProfileQuery extends Query<GetProfileInput, ProfileView> {
  constructor(private readonly profiles: ProfileRepository) {
    super();
  }

  async execute({ userId }: GetProfileInput): Promise<ProfileView> {
    const avatar = await this.profiles.findAvatar(UserId.fromString(userId));

    return { avatar: (avatar ?? Avatar.byDefault(userId)).toPrimitives() };
  }
}
