import { Credentials } from '@meal-today/account-application';
import type { NewPassword } from '@meal-today/account-domain';
import type { Auth } from '@meal-today/auth';
import type { Nullish } from '@meal-today/custom-types';
import type { Database } from '@meal-today/database';
import type { KyselyUnitOfWork } from '@meal-today/kysely-unit-of-work';
import { UserId } from '@meal-today/shared-kernel';

export class BetterAuthCredentials extends Credentials {
  constructor(
    private readonly auth: Auth,
    private readonly uow: KyselyUnitOfWork<Database>,
  ) {
    super();
  }

  async findUserId(username: string): Promise<Nullish<UserId>> {
    const row = await this.uow.db
      .selectFrom('user')
      .select('id')
      .where('username', '=', username)
      .executeTakeFirst();

    return row && UserId.fromString(row.id);
  }

  async replacePassword(userId: UserId, password: NewPassword): Promise<void> {
    const context = await this.auth.$context;
    const hash = await context.password.hash(password.value);

    await context.internalAdapter.updatePassword(userId.toPrimitives(), hash);
    await context.internalAdapter.deleteUserSessions(userId.toPrimitives());
  }
}
