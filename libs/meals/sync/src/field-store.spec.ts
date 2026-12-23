import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import * as fc from 'fast-check';

import { FieldStore } from './field-store';
import {
  changesArbitrary,
  DEVICE_IDS,
  hlc,
  randomsArbitrary,
  shuffled,
} from './test-support/arbitraries';

const [PHONE, LAPTOP] = DEVICE_IDS as [string, string];

describe('FieldStore', () => {
  test('ends up the same whatever the order and number of deliveries', () => {
    fc.assert(
      fc.property(
        changesArbitrary,
        randomsArbitrary,
        fc.array(fc.nat()),
        (changes, randoms, repeats) => {
          const repeated = [
            ...changes,
            ...repeats.map(index => changes[index % changes.length]).filter(Boolean),
          ];
          const inOrder = FieldStore.of(changes);
          const shuffledAndRepeated = FieldStore.of(shuffled(repeated, randoms) as typeof changes);

          assert.deepEqual(shuffledAndRepeated.changes(), inOrder.changes());
        },
      ),
    );
  });

  test('keeps the change with the later HLC, and tells whether one won', () => {
    const store = new FieldStore();
    const record = 'day/2026-12-23';

    assert.ok(store.apply({ record, field: 'craving', value: 'queso', hlc: hlc(2, 0, LAPTOP) }));
    assert.ok(!store.apply({ record, field: 'craving', value: 'arroz', hlc: hlc(1, 0, PHONE) }));
    assert.ok(!store.apply({ record, field: 'craving', value: 'queso', hlc: hlc(2, 0, LAPTOP) }));

    assert.equal(store.value(record, 'craving'), 'queso');
  });

  test('leaves out of a record the fields set to nothing', () => {
    const store = FieldStore.of([
      { record: 'shopping/tomate', field: 'listed', value: 'tomates', hlc: hlc(1, 0, PHONE) },
      { record: 'shopping/tomate', field: 'bought', value: null, hlc: hlc(1, 0, PHONE) },
    ]);

    assert.deepEqual([...store.fieldsOf('shopping/tomate').keys()], ['listed']);
  });
});
