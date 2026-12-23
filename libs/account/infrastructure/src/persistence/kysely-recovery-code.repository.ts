import { RecoveryCodeRepository } from '@meal-today/account-application';
import type { Nullish } from '@meal-today/custom-types';
import type { Database } from '@meal-today/database';
import type { KyselyUnitOfWork } from '@meal-today/kysely-unit-of-work';
import type { UserId } from '@meal-today/shared-kernel';

export class KyselyRecoveryCodeRepository extends RecoveryCodeRepository {
  constructor(private readonly uow: KyselyUnitOfWork<Database>) {
    super();
  }

  async findCreatedAt(userId: UserId): Promise<Nullish<Date>> {
    const row = await this.uow.db
      .selectFrom('recoveryCode')
      .select('createdAt')
      .where('userId', '=', userId.toPrimitives())
      .executeTakeFirst();

    return row?.createdAt;
  }

  async save(userId: UserId, hash: string): Promise<void> {
    await this.uow.db
      .insertInto('recoveryCode')
      .values({ userId: userId.toPrimitives(), codeHash: hash })
      .onConflict(conflict =>
        conflict.column('userId').doUpdateSet({ codeHash: hash, createdAt: new Date() }),
      )
      .execute();
  }

  async consume(userId: UserId, hash: string): Promise<boolean> {
    const { numDeletedRows } = await this.uow.db
      .deleteFrom('recoveryCode')
      .where('userId', '=', userId.toPrimitives())
      .where('codeHash', '=', hash)
      .executeTakeFirst();

    return numDeletedRows > 0n;
  }
}
