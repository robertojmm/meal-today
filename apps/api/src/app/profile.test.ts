import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { NestApplication } from '@nestjs/core';

import { AVATAR_STYLES } from '@meal-today/account-domain';
import type { UnknownAny } from '@meal-today/custom-types';

import { signUp, startTestApp } from './test-support/test-app.js';

describe('Profile API', () => {
  let app: NestApplication;
  let url: string;

  async function call(method: string, path: string, cookie: string, body?: object) {
    const response = await fetch(`${url}/api/v1/account/${path}`, {
      method,
      headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();

    return { status: response.status, body: (text ? JSON.parse(text) : null) as UnknownAny };
  }

  before(async () => {
    ({ app, url } = await startTestApp());
  });

  after(() => app?.close());

  test('is only for signed-in users', async () => {
    assert.equal((await call('GET', 'profile', '')).status, 401);
    assert.equal(
      (await call('PUT', 'profile/avatar', '', { style: 'lorelei', seed: 'a' })).status,
      401,
    );
  });

  test('gives an avatar by default, keeps the one picked, and refuses one it cannot draw', async () => {
    const cookie = await signUp(url, 'painter');
    const first = await call('GET', 'profile', cookie);

    assert.equal(first.status, 200);
    assert.ok(AVATAR_STYLES.includes(first.body.avatar.style));
    assert.deepEqual((await call('GET', 'profile', cookie)).body, first.body);

    const picked = await call('PUT', 'profile/avatar', cookie, {
      style: 'notionists',
      seed: 'zz9k',
    });
    assert.equal(picked.status, 200);
    assert.deepEqual((await call('GET', 'profile', cookie)).body, {
      avatar: { style: 'notionists', seed: 'zz9k' },
    });

    for (const avatar of [
      { style: 'pixel-art', seed: 'a' },
      { style: 'lorelei', seed: 'a b' },
      { style: 'lorelei' },
    ]) {
      assert.equal((await call('PUT', 'profile/avatar', cookie, avatar)).status, 400);
    }
  });

  test('each user has their own', async () => {
    const one = await call('GET', 'profile', await signUp(url, 'first_face'));
    const other = await call('GET', 'profile', await signUp(url, 'second_face'));

    assert.notDeepEqual(one.body, other.body);
  });
});
