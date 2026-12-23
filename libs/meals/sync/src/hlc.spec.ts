import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import * as fc from 'fast-check';

import { Uuid } from '@meal-today/domain-driven-design-domain';

import { Hlc, HybridClock, MAX_COUNTER } from './hlc';
import { DEVICE_IDS, hlcArbitrary } from './test-support/arbitraries';

const DEVICE = Uuid.fromString(DEVICE_IDS[0] as string);

describe('Hlc', () => {
  test('is written and read back the same', () => {
    fc.assert(
      fc.property(hlcArbitrary, text => assert.equal(Hlc.fromString(text).toPrimitives(), text)),
    );
  });

  test('orders by time, then counter, then device, when compared as text', () => {
    const early = new Hlc({ time: 9, counter: 99, deviceId: DEVICE });
    const later = new Hlc({ time: 10, counter: 0, deviceId: DEVICE });

    assert.ok(later.isAfter(early));
    assert.ok(later.toPrimitives() > early.toPrimitives());
  });

  test('rejects text that is not an HLC', () => {
    assert.throws(() => Hlc.fromString('yesterday'));
  });

  test('tells when it is too far ahead of a clock', () => {
    const stamp = new Hlc({ time: 70_000, counter: 0, deviceId: DEVICE });

    assert.ok(stamp.isAheadOf(0, 60_000));
    assert.ok(!stamp.isAheadOf(10_000, 60_000));
  });
});

describe('HybridClock', () => {
  test('stamps later each time, even when the device clock goes back', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 1000 }), { minLength: 1, maxLength: 50 }),
        times => {
          const clock = new HybridClock(DEVICE, () => times.shift() ?? 0);
          let previous = '';

          for (let index = 0; index < 50; index++) {
            const stamp = clock.tick().toPrimitives();

            assert.ok(stamp > previous);
            previous = stamp;
          }
        },
      ),
    );
  });

  test('stamps after a stamp received from elsewhere', () => {
    fc.assert(
      fc.property(hlcArbitrary, fc.integer({ min: 0, max: 60 }), (text, now) => {
        const clock = new HybridClock(DEVICE, () => now);

        clock.receive(Hlc.fromString(text));

        assert.ok(clock.tick().toPrimitives() > text);
      }),
    );
  });

  test('moves on to the next millisecond when the counter is full', () => {
    const clock = new HybridClock(
      DEVICE,
      () => 5,
      new Hlc({ time: 5, counter: MAX_COUNTER, deviceId: DEVICE }),
    );

    const stamp = clock.tick();

    assert.equal(stamp.time, 6);
    assert.equal(stamp.counter, 0);
  });
});
