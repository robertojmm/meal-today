import { type Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // What others see of a user: for now, the avatar they picked. No row means the one by default.
  await db.schema
    .createTable('profile')
    .addColumn('user_id', 'text', column =>
      column.primaryKey().references('user.id').onDelete('cascade'),
    )
    .addColumn('avatar_style', 'text', column => column.notNull())
    .addColumn('avatar_seed', 'text', column => column.notNull())
    .addColumn('updated_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable('profile').execute();
}
