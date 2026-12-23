import { type Kysely, sql } from 'kysely';

export async function up(db: Kysely<unknown>): Promise<void> {
  // The people who share a recipe book, its days and its shopping list. Alone, a family of one.
  await db.schema
    .createTable('family')
    .addColumn('id', 'text', column => column.primaryKey())
    .addColumn('created_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .execute();

  // Each account is in one family at most; in none until its first sync.
  await db.schema
    .createTable('family_member')
    .addColumn('user_id', 'text', column =>
      column.primaryKey().references('user.id').onDelete('cascade'),
    )
    .addColumn('family_id', 'text', column =>
      column.notNull().references('family.id').onDelete('cascade'),
    )
    .addColumn('joined_at', 'timestamptz', column => column.notNull().defaultTo(sql`now()`))
    .execute();
  await db.schema
    .createIndex('family_member_family_id_idx')
    .on('family_member')
    .column('family_id')
    .execute();

  // The link to join a family, which any member shares. A new one replaces the old one.
  await db.schema
    .createTable('family_link')
    .addColumn('family_id', 'text', column =>
      column.primaryKey().references('family.id').onDelete('cascade'),
    )
    .addColumn('token', 'text', column => column.notNull().unique())
    .addColumn('created_by', 'text', column =>
      column.notNull().references('user.id').onDelete('cascade'),
    )
    .addColumn('expires_at', 'timestamptz', column => column.notNull())
    .execute();

  // Every account that already syncs becomes a family of one, with its own id.
  await sql`insert into family (id) select user_id from meal_sync_state`.execute(db);
  await sql`insert into family_member (user_id, family_id) select user_id, user_id from meal_sync_state`.execute(
    db,
  );

  for (const table of ['meal_sync_state', 'meal_field']) {
    await sql`alter table ${sql.table(table)} drop constraint ${sql.raw(`${table}_user_id_fkey`)}`.execute(
      db,
    );
    await sql`alter table ${sql.table(table)} rename column user_id to family_id`.execute(db);
    await sql`alter table ${sql.table(table)} add constraint ${sql.raw(`${table}_family_id_fkey`)} foreign key (family_id) references family (id) on delete cascade`.execute(
      db,
    );
  }
  await sql`alter index meal_field_user_id_seq_idx rename to meal_field_family_id_seq_idx`.execute(
    db,
  );

  // Bans are each person's: until now, the only person was the owner of the fields.
  await sql`update meal_field set field = 'bannedAt/' || family_id where field = 'bannedAt' and record like 'dish/%'`.execute(
    db,
  );

  // Whoever leaves a family, or deletes their account, takes their bans; the last one, the family.
  await sql`
    create function forget_family_member() returns trigger language plpgsql as $$
    begin
      delete from meal_field where family_id = old.family_id and field = 'bannedAt/' || old.user_id;
      delete from family where id = old.family_id
        and not exists (select 1 from family_member where family_id = old.family_id);
      return old;
    end
    $$`.execute(db);
  await sql`
    create trigger family_member_forget after delete on family_member
    for each row execute function forget_family_member()`.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await sql`drop trigger family_member_forget on family_member`.execute(db);
  await sql`drop function forget_family_member`.execute(db);
  await sql`update meal_field set field = 'bannedAt' where field = 'bannedAt/' || family_id`.execute(
    db,
  );
  await sql`alter index meal_field_family_id_seq_idx rename to meal_field_user_id_seq_idx`.execute(
    db,
  );
  for (const table of ['meal_sync_state', 'meal_field']) {
    await sql`alter table ${sql.table(table)} drop constraint ${sql.raw(`${table}_family_id_fkey`)}`.execute(
      db,
    );
    await sql`alter table ${sql.table(table)} rename column family_id to user_id`.execute(db);
    await sql`alter table ${sql.table(table)} add constraint ${sql.raw(`${table}_user_id_fkey`)} foreign key (user_id) references "user" (id) on delete cascade`.execute(
      db,
    );
  }
  await db.schema.dropTable('family_link').execute();
  await db.schema.dropTable('family_member').execute();
  await db.schema.dropTable('family').execute();
}
