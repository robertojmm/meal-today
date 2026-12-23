import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { NestApplication } from '@nestjs/core';

import type { UnknownAny } from '@meal-today/custom-types';
import { Uuid } from '@meal-today/domain-driven-design-domain';
import {
  changesBetween,
  dayFrom,
  dishesFrom,
  type FieldChange,
  FieldStore,
  Hlc,
  snapshotOfDay,
  snapshotOfDishes,
} from '@meal-today/meals-sync';

import { signUp, startTestApp } from './test-support/test-app.js';

const PHONE = Uuid.fromString('aaaaaaaa-1111-4111-8111-111111111111');
const LAPTOP = Uuid.fromString('bbbbbbbb-2222-4222-8222-222222222222');
const TORTILLA = '3f2b6c1e-8a4d-4c2e-9b1a-0d5e7f6a8b11';
const OTHER_TORTILLA = '7a9c2d4e-1b3f-4e5a-8c6d-2f4a6b8c0d22';

const stamp = (ago: number, device = PHONE) =>
  new Hlc({ time: Date.now() - ago, counter: 0, deviceId: device }).toPrimitives();

const dish = (id: string, name: string, ingredients: string[], hlc: string) =>
  changesBetween(new Map(), snapshotOfDishes([{ id, name, ingredients }]), hlc);

describe('Meals sync API', () => {
  let app: NestApplication;
  let url: string;

  async function call(method: string, path: string, cookie: string, body?: object) {
    const response = await fetch(`${url}/api/v1/meals/sync/${path}`, {
      method,
      headers: { cookie, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const text = await response.text();

    return { status: response.status, body: (text ? JSON.parse(text) : null) as UnknownAny };
  }

  const push = async (cookie: string, changes: FieldChange[]) => {
    const answer = await call('POST', 'push', cookie, { changes });
    assert.equal(answer.status, 200, JSON.stringify(answer.body));

    return answer.body as { results: { status: string; reason?: string }[]; serverTime: number };
  };

  async function pullAll(cookie: string, from = 0) {
    let since = from;
    const store = new FieldStore();
    let page: UnknownAny;

    do {
      const answer = await call('GET', `pull?since=${since}`, cookie);
      assert.equal(answer.status, 200, JSON.stringify(answer.body));
      page = answer.body;
      for (const change of page.changes as FieldChange[]) {
        store.apply(change);
      }
      since = page.cursor;
    } while (page.hasMore);

    return {
      store,
      cursor: since,
      recipeBookId: page.recipeBookId,
      shoppingListId: page.shoppingListId,
    };
  }

  before(async () => {
    ({ app, url } = await startTestApp());
  });

  after(() => app?.close());

  test('is only for signed-in users', async () => {
    assert.equal((await call('GET', 'pull', '')).status, 401);
    assert.equal((await call('POST', 'push', '', { changes: [] })).status, 401);
  });

  test('turns down requests of the wrong shape', async () => {
    const cookie = await signUp(url, 'shapes');

    assert.equal((await call('GET', 'pull?since=-1', cookie)).status, 400);
    assert.equal((await call('POST', 'push', cookie, { changes: [{ record: 'x' }] })).status, 400);
    assert.equal(
      (await call('POST', 'push', cookie, { changes: Array.from({ length: 501 }, () => ({})) }))
        .status,
      400,
    );
  });

  test('a new account starts empty, with ids that stay the same', async () => {
    const cookie = await signUp(url, 'newcomer');

    const first = await pullAll(cookie);
    const second = await pullAll(cookie);

    assert.deepEqual(first.store.changes(), []);
    assert.equal(first.cursor, 0);
    assert.ok(Uuid.fromString(first.recipeBookId));
    assert.ok(Uuid.fromString(first.shoppingListId));
    assert.equal(second.recipeBookId, first.recipeBookId);
    assert.equal(second.shoppingListId, first.shoppingListId);
  });

  test('two devices end up with the same dishes and days', async () => {
    const cookie = await signUp(url, 'household');

    const tortilla = dish(TORTILLA, 'Tortilla', ['huevos', 'patatas'], stamp(5000));
    const phone = await push(cookie, [
      ...tortilla,
      { record: 'dish/not-an-id', field: 'name', value: 'Pisto', hlc: stamp(5000) },
      {
        record: 'day/2026-12-23',
        field: 'craving',
        value: 'queso',
        hlc: stamp(60 * 60_000, LAPTOP),
      },
    ]);
    assert.deepEqual(
      phone.results.map(({ status }) => status),
      [...tortilla.map(() => 'accepted'), 'rejected', 'accepted'],
    );
    assert.ok(Math.abs(phone.serverTime - Date.now()) < 10_000);

    const { cursor } = await pullAll(cookie);
    const laptop = await push(cookie, [
      ...dish(OTHER_TORTILLA, 'tortilla', ['cebolla'], stamp(1000, LAPTOP)),
      ...changesBetween(
        new Map(),
        snapshotOfDay({
          date: '2026-12-24',
          skipped: [],
          missingIngredients: [],
          meal: { dishId: OTHER_TORTILLA, dishName: 'tortilla' },
        }),
        stamp(1000, LAPTOP),
      ),
      { record: 'day/2026-12-23', field: 'craving', value: 'arroz', hlc: stamp(2 * 60 * 60_000) },
      { record: 'day/2026-12-25', field: 'craving', value: 'turrón', hlc: stamp(-5 * 60_000) },
    ]);
    assert.deepEqual(laptop.results.slice(-2), [
      { status: 'superseded' },
      { status: 'rejected', reason: 'clock-ahead' },
    ]);

    const everything = (await pullAll(cookie)).store;
    const since = await pullAll(cookie, cursor);

    assert.deepEqual(dishesFrom(everything), [
      { id: TORTILLA, name: 'Tortilla', ingredients: ['huevos', 'patatas', 'cebolla'] },
    ]);
    assert.equal(dayFrom(everything, '2026-12-23').craving, 'queso');
    assert.deepEqual(dayFrom(everything, '2026-12-24').meal, {
      dishId: TORTILLA,
      dishName: 'tortilla',
    });
    assert.ok(since.store.changes().length > 0);
    assert.ok(since.store.changes().every(({ record }) => !record.startsWith('day/2026-12-23')));
  });

  test('each account only sees its own', async () => {
    const cookie = await signUp(url, 'stranger');

    assert.deepEqual((await pullAll(cookie)).store.changes(), []);
  });
});
