import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import * as fc from 'fast-check';

import { Day, Dish, type DishPrimitives, ShoppingList } from '@meal-today/meals-domain';

import {
  dayFrom,
  dishesFrom,
  type Snapshot,
  shoppingItemsFrom,
  snapshotOfDay,
  snapshotOfDishes,
  snapshotOfShoppingList,
} from './aggregate-fields';
import { changesBetween } from './changes-between';
import { FieldStore } from './field-store';
import {
  DEVICE_IDS,
  dayArbitrary,
  dishesArbitrary,
  hlc,
  shoppingListArbitrary,
} from './test-support/arbitraries';

const DEVICE = DEVICE_IDS[0] as string;
const EMPTY: Snapshot = new Map();

/** Saves each state in turn, as a device would, and returns the fields it ends up with. */
function saved(snapshots: readonly Snapshot[]): FieldStore {
  const store = new FieldStore();
  let previous = EMPTY;

  snapshots.forEach((snapshot, index) => {
    for (const change of changesBetween(previous, snapshot, hlc(index + 1, 0, DEVICE))) {
      store.apply(change);
    }
    previous = snapshot;
  });

  return store;
}

const byId = (dishes: readonly DishPrimitives[]) =>
  [...dishes].sort((a, b) => (a.id < b.id ? -1 : 1));

describe('Fields of the aggregates', () => {
  test('give back the dishes they were made from, the domain agreeing', () => {
    fc.assert(
      fc.property(dishesArbitrary, dishes => {
        const back = dishesFrom(saved([snapshotOfDishes(dishes)]));

        assert.deepEqual(byId(back), byId(dishes));
        for (const dish of back) {
          assert.deepEqual(Dish.fromPrimitives(dish).toPrimitives(), dish);
        }
      }),
    );
  });

  test('follow the recipe book through changes, deleting and bringing dishes back', () => {
    fc.assert(
      fc.property(fc.array(dishesArbitrary, { minLength: 1, maxLength: 6 }), books => {
        const store = saved(books.map(snapshotOfDishes));

        assert.deepEqual(byId(dishesFrom(store)), byId(books.at(-1) ?? []));
      }),
    );
  });

  test('follow a day through changes', () => {
    fc.assert(
      fc.property(fc.array(dayArbitrary, { minLength: 1, maxLength: 6 }), days => {
        const last = days.at(-1) as (typeof days)[number];
        const back = dayFrom(saved(days.map(snapshotOfDay)), last.date);

        assert.deepEqual(sortedDay(back), sortedDay(last));
        assert.doesNotThrow(() => Day.fromPrimitives(back));
      }),
    );
  });

  test('follow the shopping list through changes, in the order items were added', () => {
    fc.assert(
      fc.property(shoppingListArbitrary, list => {
        // Each item added by a save of its own, as one is added at a time.
        const saves = list.items.map((_, index) =>
          snapshotOfShoppingList({ ...list, items: list.items.slice(0, index + 1) }),
        );
        const back = shoppingItemsFrom(saved(saves));

        assert.deepEqual(back, list.items);
        assert.doesNotThrow(() => ShoppingList.fromPrimitives({ id: list.id, items: back }));
      }),
    );
  });

  test('change only the fields that changed', () => {
    const dish = {
      id: '3f2b6c1e-8a4d-4c2e-9b1a-0d5e7f6a8b11',
      name: 'Tortilla',
      ingredients: ['huevos'],
    };
    const before = snapshotOfDishes([dish]);
    const after = snapshotOfDishes([{ ...dish, bannedAt: '2026-12-23T12:00:00.000Z' }]);

    assert.deepEqual(changesBetween(before, after, hlc(2, 0, DEVICE)), [
      {
        record: `dish/${dish.id}`,
        field: 'bannedAt',
        value: '2026-12-23T12:00:00.000Z',
        hlc: hlc(2, 0, DEVICE),
      },
    ]);
  });

  test('leave a tombstone for a deleted dish, and nothing else', () => {
    const dish = { id: '3f2b6c1e-8a4d-4c2e-9b1a-0d5e7f6a8b11', name: 'Tortilla', ingredients: [] };

    assert.deepEqual(changesBetween(snapshotOfDishes([dish]), EMPTY, hlc(2, 0, DEVICE)), [
      { record: `dish/${dish.id}`, field: 'deleted', value: true, hlc: hlc(2, 0, DEVICE) },
    ]);
  });
});

function sortedDay(day: ReturnType<typeof dayFrom>) {
  return {
    ...day,
    skipped: [...day.skipped].sort(),
    missingIngredients: [...day.missingIngredients].sort(),
  };
}
