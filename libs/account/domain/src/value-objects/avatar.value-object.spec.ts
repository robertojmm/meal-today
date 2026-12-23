import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { InvalidAvatarException } from '../exceptions/invalid-avatar.exception';
import { AVATAR_STYLES, Avatar } from './avatar.value-object';

describe('Avatar', () => {
  test('is a style and a seed', () => {
    assert.deepEqual(Avatar.create('lorelei', 'k3x9a').toPrimitives(), {
      style: 'lorelei',
      seed: 'k3x9a',
    });
  });

  test('refuses a style it does not know, or a seed it cannot use', () => {
    assert.throws(() => Avatar.create('pixel-art', 'k3x9a'), InvalidAvatarException);
    assert.throws(() => Avatar.create('lorelei', ''), InvalidAvatarException);
    assert.throws(() => Avatar.create('lorelei', 'a b'), InvalidAvatarException);
    assert.throws(() => Avatar.create('lorelei', 'x'.repeat(65)), InvalidAvatarException);
  });

  test('has one by default, the same for the same user, of a style it offers', () => {
    const avatar = Avatar.byDefault('user-1');

    assert.deepEqual(avatar, Avatar.byDefault('user-1'));
    assert.notDeepEqual(avatar.toPrimitives(), Avatar.byDefault('user-2').toPrimitives());
    assert.ok(AVATAR_STYLES.includes(avatar.style));
    assert.ok(Avatar.create(avatar.style, avatar.seed));
  });
});
