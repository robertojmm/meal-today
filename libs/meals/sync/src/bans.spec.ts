import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { personalStore, toFamily, toPerson } from './bans';
import { FieldStore } from './field-store';
import { SERVER_DEVICE_ID } from './hlc';
import { settle } from './settle';
import { DEVICE_IDS, DISH_IDS, hlc } from './test-support/arbitraries';

const [PHONE] = DEVICE_IDS as [string];
const [OLDER, NEWER] = DISH_IDS as [string, string];
const ANA = '0b5f2a3c-1d1e-4f3a-9a77-2c8f1b6a0001';
const LUIS = '0b5f2a3c-1d1e-4f3a-9a77-2c8f1b6a0002';
const SERVER = SERVER_DEVICE_ID.toPrimitives();

describe('bans in a family', () => {
  test('a ban from a device is kept as the ban of whoever made it', () => {
    const change = {
      record: `dish/${OLDER}`,
      field: 'bannedAt',
      value: '2026-12-01',
      hlc: hlc(1, 0, PHONE),
    };

    assert.deepEqual(toFamily(change, ANA), { ...change, field: `bannedAt/${ANA}` });
    assert.deepEqual(toFamily({ ...change, field: 'name', value: 'Pisto' }, ANA).field, 'name');
  });

  test('each person sees their own ban as the plain one, and nothing of the others', () => {
    const mine = {
      record: `dish/${OLDER}`,
      field: `bannedAt/${ANA}`,
      value: '2026-12-01',
      hlc: hlc(1, 0, PHONE),
    };

    assert.equal(toPerson(mine, ANA)?.field, 'bannedAt');
    assert.equal(toPerson(mine, LUIS), undefined);

    const seen = personalStore(FieldStore.of([mine]), LUIS);
    assert.equal(seen.value(`dish/${OLDER}`, 'bannedAt'), null);
  });

  test('when two dishes merge, each person keeps their ban', () => {
    const at = (time: number) => hlc(time, 0, PHONE);
    const store = FieldStore.of([
      { record: `dish/${OLDER}`, field: 'created', value: true, hlc: at(1) },
      { record: `dish/${OLDER}`, field: 'name', value: 'Pisto', hlc: at(1) },
      { record: `dish/${OLDER}`, field: 'ingredients', value: [], hlc: at(1) },
      { record: `dish/${OLDER}`, field: `bannedAt/${ANA}`, value: '2026-12-05', hlc: at(1) },
      { record: `dish/${NEWER}`, field: 'created', value: true, hlc: at(2) },
      { record: `dish/${NEWER}`, field: 'name', value: 'pisto', hlc: at(2) },
      { record: `dish/${NEWER}`, field: 'ingredients', value: [], hlc: at(2) },
      { record: `dish/${NEWER}`, field: `bannedAt/${ANA}`, value: '2026-12-02', hlc: at(2) },
      { record: `dish/${NEWER}`, field: `bannedAt/${LUIS}`, value: '2026-12-03', hlc: at(2) },
    ]);
    let counter = 0;

    settle(store, () => hlc(1_000, counter++, SERVER));

    assert.equal(store.value(`dish/${OLDER}`, `bannedAt/${ANA}`), '2026-12-05');
    assert.equal(store.value(`dish/${OLDER}`, `bannedAt/${LUIS}`), '2026-12-03');
    assert.equal(store.value(`dish/${NEWER}`, 'mergedInto'), OLDER);
  });
});
