import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { AloneInFamilyException } from '../exceptions/alone-in-family.exception';
import { AlreadyInFamilyException } from '../exceptions/already-in-family.exception';
import { NotAloneInFamilyException } from '../exceptions/not-alone-in-family.exception';
import { NotInFamilyException } from '../exceptions/not-in-family.exception';
import { Family } from './family.aggregate';

const family = (members: string[]) => Family.fromPrimitives({ id: 'family', members });

describe('Family', () => {
  test('only members share the link, and nobody joins a family they are in', () => {
    assert.doesNotThrow(() => family(['ana']).mayInvite('ana'));
    assert.throws(() => family(['ana']).mayInvite('eva'), NotInFamilyException);
    assert.doesNotThrow(() => family(['ana']).mayBeJoinedBy('luis'));
    assert.throws(() => family(['ana', 'luis']).mayBeJoinedBy('luis'), AlreadyInFamilyException);
  });

  test('only someone alone may join another family', () => {
    assert.doesNotThrow(() => family(['ana']).mayJoinAnother('ana'));
    assert.throws(() => family(['ana', 'luis']).mayJoinAnother('ana'), NotAloneInFamilyException);
  });

  test('only someone with company may leave', () => {
    assert.doesNotThrow(() => family(['ana', 'luis']).mayLeave('ana'));
    assert.throws(() => family(['ana']).mayLeave('ana'), AloneInFamilyException);
    assert.throws(() => family(['ana', 'luis']).mayLeave('eva'), NotInFamilyException);
  });
});
