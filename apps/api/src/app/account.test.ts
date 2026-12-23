import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { NestApplication } from '@nestjs/core';
import { type Kysely, sql } from 'kysely';

import { RECOVERY_LIMIT, RecoveryCodeResponseSchema } from '@meal-today/account-infrastructure';
import type { UnknownAny } from '@meal-today/custom-types';
import type { Database } from '@meal-today/database';

import { callAuth, readCookie, signUp, startTestApp } from './test-support/test-app.js';

const PASSWORD = 'Password1234!';

describe('Account API', () => {
  let app: NestApplication;
  let db: Kysely<Database>;
  let url: string;
  let lastIp = 0;

  const nextIp = () => `10.9.${Math.floor(++lastIp / 250)}.${lastIp % 250}`;

  async function call(method: string, path: string, cookie: string, body?: object, ip = nextIp()) {
    const response = await fetch(`${url}/api/v1/${path}`, {
      method,
      headers: { cookie, 'x-real-ip': ip, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });

    return response;
  }

  async function json(method: string, path: string, cookie: string, body?: object) {
    const response = await call(method, path, cookie, body);
    const text = await response.text();

    return { status: response.status, body: (text ? JSON.parse(text) : null) as UnknownAny };
  }

  async function ok(method: string, path: string, cookie: string, body?: object) {
    const answer = await json(method, path, cookie, body);
    assert.ok(answer.status < 300, `${method} ${path}: ${JSON.stringify(answer.body)}`);

    return answer.body;
  }

  const auth = (path: string, body: object, cookie = '') =>
    callAuth(url, path, body, { cookie, 'x-real-ip': nextIp() });

  const signIn = async (username: string, password = PASSWORD) =>
    readCookie(await auth('sign-in/username', { username, password }));

  const isSignedIn = async (cookie: string) => {
    const response = await fetch(`${url}/api/auth/get-session?disableCookieCache=true`, {
      headers: { cookie, origin: url },
    });

    return (await response.json()) !== null;
  };

  before(async () => {
    ({ app, url, db } = await startTestApp());
  });

  after(() => app?.close());

  test('is only for signed-in users, but for the recovery', async () => {
    for (const [method, path] of [
      ['GET', 'account/recovery-code'],
      ['POST', 'account/recovery-code'],
    ]) {
      assert.equal((await call(method, path, '')).status, 401, `${method} ${path}`);
    }
    assert.equal(
      (await json('POST', 'account/recover', '', { username: 'x', code: 'y', newPassword: 'z' }))
        .status,
      400,
    );
  });

  test('changing the password signs the other devices out', async () => {
    const phone = await signUp(url, 'ChangesIt');
    const laptop = await signIn('changesit');

    const response = await auth(
      'change-password',
      { currentPassword: PASSWORD, newPassword: 'another password', revokeOtherSessions: false },
      phone,
    );
    assert.equal(response.status, 200, await response.clone().text());

    assert.equal(await isSignedIn(laptop), false);
    assert.equal(await isSignedIn(await readCookie(response)), true);
    assert.equal(
      (await auth('sign-in/username', { username: 'changesit', password: PASSWORD })).status,
      401,
    );
    assert.ok(await signIn('changesit', 'another password'));
  });

  test('a wrong current password changes nothing', async () => {
    const cookie = await signUp(url, 'KeepsIt');
    const response = await auth(
      'change-password',
      { currentPassword: 'not the password', newPassword: 'another password' },
      cookie,
    );

    assert.equal(response.status, 400);
    assert.ok(await signIn('keepsit'));
  });

  test('a recovery code sets a new password, signs out everywhere, and is swapped for another', async () => {
    const cookie = await signUp(url, 'Forgetful');
    assert.deepEqual(await ok('GET', 'account/recovery-code', cookie), { hasCode: false });

    const { code } = RecoveryCodeResponseSchema.validate(
      await ok('POST', 'account/recovery-code', cookie),
    );
    assert.match(code, /^[0-9A-Z]{4}(-[0-9A-Z]{4}){3}$/);
    const status = await ok('GET', 'account/recovery-code', cookie);
    assert.equal(status.hasCode, true);
    assert.ok(Date.parse(status.createdAt));

    const stored = await db.selectFrom('recoveryCode').select('codeHash').executeTakeFirstOrThrow();
    assert.doesNotMatch(stored.codeHash, new RegExp(code.replaceAll('-', ''), 'i'));

    const recovered = await json('POST', 'account/recover', '', {
      username: 'FORGETFUL',
      code: code.toLowerCase().replaceAll('-', ' '),
      newPassword: 'a brand new one',
    });
    assert.equal(recovered.status, 200, JSON.stringify(recovered.body));
    assert.notEqual(recovered.body.code, code);

    assert.equal(await isSignedIn(cookie), false);
    const fresh = await signIn('forgetful', 'a brand new one');
    assert.equal((await ok('GET', 'account/recovery-code', fresh)).hasCode, true);

    const again = await json('POST', 'account/recover', '', {
      username: 'forgetful',
      code,
      newPassword: 'yet another one',
    });
    assert.equal(again.status, 401);
  });

  test('a new code makes the one before useless', async () => {
    const cookie = await signUp(url, 'TwoCodes');
    const { code: old } = await ok('POST', 'account/recovery-code', cookie);
    await ok('POST', 'account/recovery-code', cookie);

    const answer = await json('POST', 'account/recover', '', {
      username: 'twocodes',
      code: old,
      newPassword: 'a brand new one',
    });
    assert.equal(answer.status, 401);
  });

  test('a wrong name and a wrong code are told apart from nothing', async () => {
    const cookie = await signUp(url, 'Guarded');
    const { code } = await ok('POST', 'account/recovery-code', cookie);

    const unknown = await json('POST', 'account/recover', '', {
      username: 'nobody_here',
      code,
      newPassword: 'a brand new one',
    });
    const wrong = await json('POST', 'account/recover', '', {
      username: 'guarded',
      code: '0000-0000-0000-0000',
      newPassword: 'a brand new one',
    });

    assert.equal(unknown.status, 401);
    assert.deepEqual(unknown.body, wrong.body);
    assert.equal(
      (
        await json('POST', 'account/recover', '', {
          username: 'guarded',
          code: 'nope!',
          newPassword: 'a brand new one',
        })
      ).status,
      422,
    );
    assert.ok(await isSignedIn(cookie));
  });

  test('turns away whoever keeps guessing', async () => {
    const ip = '10.200.0.1';
    const statuses: number[] = [];

    for (let attempt = 0; attempt <= RECOVERY_LIMIT.max; attempt++) {
      const response = await call(
        'POST',
        'account/recover',
        '',
        { username: 'guarded', code: '0000-0000-0000-0000', newPassword: 'a brand new one' },
        ip,
      );
      statuses.push(response.status);
    }

    assert.deepEqual(statuses.slice(0, -1), Array(RECOVERY_LIMIT.max).fill(401));
    assert.equal(statuses.at(-1), 429);
  });

  test('deleting the account needs the password, and takes everything of the user with it', async () => {
    const cookie = await signUp(url, 'Leaving');
    const stayer = await signUp(url, 'Staying');
    await ok('POST', 'account/recovery-code', cookie);
    const { id } = await db
      .selectFrom('user')
      .select('id')
      .where('username', '=', 'leaving')
      .executeTakeFirstOrThrow();

    const withoutPassword = await auth('delete-user', {}, cookie);
    assert.equal(withoutPassword.status, 400);
    assert.equal(((await withoutPassword.json()) as UnknownAny).code, 'PASSWORD_REQUIRED');
    assert.equal((await auth('delete-user', { password: 'not it' }, cookie)).status, 400);
    assert.ok(await isSignedIn(cookie));

    const deleted = await auth('delete-user', { password: PASSWORD }, cookie);
    assert.equal(deleted.status, 200, await deleted.clone().text());

    assert.equal(await isSignedIn(cookie), false);
    assert.equal(
      (await auth('sign-in/username', { username: 'leaving', password: PASSWORD })).status,
      401,
    );
    for (const table of ['recovery_code', 'session', 'account']) {
      const { rows } = await sql<{ count: number }>`
        select count(*)::int as count from ${sql.table(table)} where user_id = ${id}
      `.execute(db);
      assert.equal(rows[0]?.count, 0, table);
    }
    assert.ok(await isSignedIn(stayer));
  });

  test('an administrator cannot delete their own account', async () => {
    await signUp(url, 'Boss');
    await db.updateTable('user').set({ role: 'admin' }).where('username', '=', 'boss').execute();
    const cookie = await signIn('boss');

    const response = await auth('delete-user', { password: PASSWORD }, cookie);

    assert.equal(response.status, 403);
    assert.equal(((await response.json()) as UnknownAny).code, 'ADMINS_CANNOT_BE_DELETED');
    assert.ok(await isSignedIn(cookie));
  });
});
