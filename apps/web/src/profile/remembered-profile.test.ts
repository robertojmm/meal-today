import assert from 'node:assert/strict';
import { test } from 'node:test';

import { forgetProfile, readRememberedProfile, rememberProfile } from './remembered-profile';

const memory = () => {
  const items = new Map<string, string>();

  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

test('remembers the profile of each user, and forgets it', () => {
  const storage = memory();

  rememberProfile(storage, 'ana', { avatar: { style: 'lorelei', seed: 'k3x9' } });

  assert.deepEqual(readRememberedProfile(storage, 'ana'), {
    avatar: { style: 'lorelei', seed: 'k3x9' },
  });
  assert.equal(readRememberedProfile(storage, 'bea'), undefined);

  forgetProfile(storage, 'ana');
  assert.equal(readRememberedProfile(storage, 'ana'), undefined);
});

test('ignores what it cannot draw', () => {
  const storage = memory();

  for (const value of [
    'not json',
    '{"avatar":{"style":"pixel-art","seed":"a"}}',
    '{"avatar":{"style":"lorelei","seed":"a b"}}',
  ]) {
    storage.setItem('meal-today:profile:ana', value);
    assert.equal(readRememberedProfile(storage, 'ana'), undefined);
  }
});
