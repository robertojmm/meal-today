import { ProfileRepository } from '@meal-today/account-application';
import { Avatar } from '@meal-today/account-domain';
import type { Nullish } from '@meal-today/custom-types';
import type { Database } from '@meal-today/database';
import type { KyselyUnitOfWork } from '@meal-today/kysely-unit-of-work';
import type { UserId } from '@meal-today/shared-kernel';

export class KyselyProfileRepository extends ProfileRepository {
  constructor(private readonly uow: KyselyUnitOfWork<Database>) {
    super();
  }

  async findAvatar(userId: UserId): Promise<Nullish<Avatar>> {
    const row = await this.uow.db
      .selectFrom('profile')
      .select(['avatarStyle', 'avatarSeed'])
      .where('userId', '=', userId.toPrimitives())
      .executeTakeFirst();

    return row && Avatar.create(row.avatarStyle, row.avatarSeed);
  }

  async saveAvatar(userId: UserId, avatar: Avatar): Promise<void> {
    const { style, seed } = avatar.toPrimitives();

    await this.uow.db
      .insertInto('profile')
      .values({ userId: userId.toPrimitives(), avatarStyle: style, avatarSeed: seed })
      .onConflict(conflict =>
        conflict
          .column('userId')
          .doUpdateSet({ avatarStyle: style, avatarSeed: seed, updatedAt: new Date() }),
      )
      .execute();
  }
}
