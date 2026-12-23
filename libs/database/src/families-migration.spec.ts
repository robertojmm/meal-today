import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { CamelCasePlugin, Kysely, PGliteDialect, sql } from 'kysely';
import { Migrator } from 'kysely/migration';

import type { UnknownAny } from '@meal-today/custom-types';

import { MIGRATIONS } from './migrations';

test('006 turns each account that syncs into a family of one, and its ban into its own', async () => {
  const db = new Kysely<UnknownAny>({
    dialect: new PGliteDialect({ pglite: await PGlite.create() }),
    plugins: [new CamelCasePlugin()],
  });
  const migrator = new Migrator({ db, provider: { getMigrations: async () => MIGRATIONS } });
  assert.equal((await migrator.migrateTo('005_profiles')).error, undefined);

  const user = '3e2991d3-1d05-4cd7-a5f0-a7767eefced4';
  await sql`insert into "user" (id, name, email, email_verified, role, created_at, updated_at)
    values (${user}, 'Ana', 'ana@example.com', false, 'user', now(), now())`.execute(db);
  await sql`insert into meal_sync_state (user_id, seq, recipe_book_id, shopping_list_id)
    values (${user}, 2, 'book', 'list')`.execute(db);
  await sql`insert into meal_field (user_id, record, field, value, hlc, seq) values
    (${user}, 'dish/x', 'name', '"Pisto"', 'h1', 1),
    (${user}, 'dish/x', 'bannedAt', '"2026-12-20"', 'h2', 2)`.execute(db);

  assert.equal((await migrator.migrateToLatest()).error, undefined);

  const member = await db.selectFrom('familyMember').selectAll().executeTakeFirstOrThrow();
  assert.equal(member.familyId, user);
  const state = await db.selectFrom('mealSyncState').selectAll().executeTakeFirstOrThrow();
  assert.deepEqual([state.familyId, state.seq, state.recipeBookId], [user, 2, 'book']);
  const fields = await db.selectFrom('mealField').select('field').orderBy('seq').execute();
  assert.deepEqual(
    fields.map(({ field }) => field),
    ['name', `bannedAt/${user}`],
  );

  // And back, as it was.
  assert.equal((await migrator.migrateTo('005_profiles')).error, undefined);
  const back = await db
    .selectFrom('mealField')
    .select(['userId', 'field'])
    .orderBy('seq')
    .execute();
  assert.deepEqual(back, [
    { userId: user, field: 'name' },
    { userId: user, field: 'bannedAt' },
  ]);
});
