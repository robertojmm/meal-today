import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { Avatar, InvalidAvatarException } from '@meal-today/account-domain';

import { GetProfileQuery } from '../queries/get-profile.query';
import { InMemoryProfiles } from '../test-support/fakes';
import { ChangeAvatarUseCase } from './change-avatar.use-case';

const USER = '5f2c9a1e-7b3d-4e8f-9a2b-6c4d8e0f1a2b';

describe('ChangeAvatarUseCase', () => {
  test('a new user has the avatar by default, until choosing another', async () => {
    const profiles = new InMemoryProfiles();
    const getProfile = new GetProfileQuery(profiles);
    const changeAvatar = new ChangeAvatarUseCase(profiles);

    assert.deepEqual(
      (await getProfile.execute({ userId: USER })).avatar,
      Avatar.byDefault(USER).toPrimitives(),
    );

    const changed = await changeAvatar.execute({ userId: USER, style: 'lorelei', seed: 'abc123' });

    assert.deepEqual(changed.avatar, { style: 'lorelei', seed: 'abc123' });
    assert.deepEqual((await getProfile.execute({ userId: USER })).avatar, changed.avatar);
  });

  test('refuses an avatar it cannot draw, and keeps the one before', async () => {
    const profiles = new InMemoryProfiles();
    const changeAvatar = new ChangeAvatarUseCase(profiles);

    await assert.rejects(
      changeAvatar.execute({ userId: USER, style: 'pixel-art', seed: 'abc' }),
      InvalidAvatarException,
    );
    assert.equal(profiles.avatars.size, 0);
  });
});
