import type { Database } from '@meal-today/database';
import { Uuid } from '@meal-today/domain-driven-design-domain';
import type { KyselyUnitOfWork } from '@meal-today/kysely-unit-of-work';
import {
  FieldRepository,
  type NumberedChange,
  type SyncAccount,
} from '@meal-today/meals-application';
import type { FieldChange, FieldValue } from '@meal-today/meals-sync';

export class KyselyFieldRepository extends FieldRepository {
  constructor(private readonly uow: KyselyUnitOfWork<Database>) {
    super();
  }

  async lock(userId: string): Promise<SyncAccount> {
    await this.create(userId);

    return this.uow.db
      .selectFrom('mealSyncState')
      .select(['seq', 'recipeBookId', 'shoppingListId'])
      .where('userId', '=', userId)
      .forUpdate()
      .executeTakeFirstOrThrow();
  }

  async findOrCreate(userId: string): Promise<SyncAccount> {
    await this.create(userId);

    return this.uow.db
      .selectFrom('mealSyncState')
      .select(['seq', 'recipeBookId', 'shoppingListId'])
      .where('userId', '=', userId)
      .executeTakeFirstOrThrow();
  }

  async findAll(userId: string): Promise<FieldChange[]> {
    const rows = await this.uow.db
      .selectFrom('mealField')
      .select(['record', 'field', 'value', 'hlc'])
      .where('userId', '=', userId)
      .execute();

    return rows.map(toChange);
  }

  async save(userId: string, changes: readonly FieldChange[]): Promise<void> {
    if (changes.length === 0) {
      return;
    }

    const { seq: last } = await this.uow.db
      .updateTable('mealSyncState')
      .set(eb => ({ seq: eb('seq', '+', changes.length) }))
      .where('userId', '=', userId)
      .returning('seq')
      .executeTakeFirstOrThrow();
    const first = last - changes.length + 1;

    await this.uow.db
      .insertInto('mealField')
      .values(
        changes.map(({ record, field, value, hlc }, index) => ({
          userId,
          record,
          field,
          value: value === null ? null : JSON.stringify(value),
          hlc,
          seq: first + index,
        })),
      )
      .onConflict(conflict =>
        conflict.columns(['userId', 'record', 'field']).doUpdateSet(eb => ({
          value: eb.ref('excluded.value'),
          hlc: eb.ref('excluded.hlc'),
          seq: eb.ref('excluded.seq'),
          changedAt: new Date(),
        })),
      )
      .execute();
  }

  async findSince(userId: string, seq: number, limit: number): Promise<NumberedChange[]> {
    const rows = await this.uow.db
      .selectFrom('mealField')
      .select(['record', 'field', 'value', 'hlc', 'seq'])
      .where('userId', '=', userId)
      .where('seq', '>', seq)
      .orderBy('seq')
      .limit(limit)
      .execute();

    return rows.map(row => ({ seq: row.seq, change: toChange(row) }));
  }

  /** The first time an account syncs, it gets its own recipe book and shopping list. */
  private async create(userId: string): Promise<void> {
    await this.uow.db
      .insertInto('mealSyncState')
      .values({
        userId,
        recipeBookId: Uuid.generate().toPrimitives(),
        shoppingListId: Uuid.generate().toPrimitives(),
      })
      .onConflict(conflict => conflict.column('userId').doNothing())
      .execute();
  }
}

function toChange(row: {
  record: string;
  field: string;
  value: unknown;
  hlc: string;
}): FieldChange {
  return {
    record: row.record,
    field: row.field,
    value: (row.value ?? null) as FieldValue,
    hlc: row.hlc,
  };
}
