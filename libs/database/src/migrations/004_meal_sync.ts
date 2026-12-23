import { type Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // One row per account that syncs: the last number given to a change, and the ids of its aggregates.
  await db.schema
    .createTable('meal_sync_state')
    .addColumn('user_id', 'text', column =>
      column.primaryKey().references('user.id').onDelete('cascade'),
    )
    .addColumn('seq', 'integer', column => column.notNull().defaultTo(0))
    .addColumn('recipe_book_id', 'text', column => column.notNull())
    .addColumn('shopping_list_id', 'text', column => column.notNull())
    .execute();

  // The latest value of each field, numbered by when it last changed, so a device pulls from a number.
  await db.schema
    .createTable('meal_field')
    .addColumn('user_id', 'text', column =>
      column.notNull().references('user.id').onDelete('cascade'),
    )
    .addColumn('record', 'text', column => column.notNull())
    .addColumn('field', 'text', column => column.notNull())
    .addColumn('value', 'jsonb')
    .addColumn('hlc', 'text', column => column.notNull())
    .addColumn('seq', 'integer', column => column.notNull())
    .addColumn('changed_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .addPrimaryKeyConstraint('meal_field_pkey', ['user_id', 'record', 'field'])
    .execute();

  await db.schema
    .createIndex('meal_field_user_id_seq_idx')
    .on('meal_field')
    .columns(['user_id', 'seq'])
    .unique()
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('meal_field').execute();
  await db.schema.dropTable('meal_sync_state').execute();
}
