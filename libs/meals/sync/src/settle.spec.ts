import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import * as fc from 'fast-check';

import { Dish, DishName, RecipeBook, RecipeBookId } from '@meal-today/meals-domain';

import {
  dayFrom,
  dishesFrom,
  snapshotOfDay,
  snapshotOfDishes,
  storedDishes,
} from './aggregate-fields';
import { changesBetween } from './changes-between';
import { type FieldChange, FieldStore } from './field-store';
import { SERVER_DEVICE_ID } from './hlc';
import { settle } from './settle';
import {
  DEVICE_IDS,
  DISH_IDS,
  dayArbitrary,
  dishesArbitrary,
  hlc,
  randomsArbitrary,
  shuffled,
} from './test-support/arbitraries';

const [PHONE, LAPTOP] = DEVICE_IDS as [string, string];
const [OLDER, NEWER] = DISH_IDS as [string, string];
const DATE = '2026-12-23';
const SERVER = SERVER_DEVICE_ID.toPrimitives();

/** The server's stamps: after anything a device made in these tests. */
function serverStamps(): () => string {
  let counter = 0;

  return () => hlc(1_000, counter++, SERVER);
}

/** What one device saved, from nothing, at the given time. */
function savedOn(
  device: string,
  time: number,
  ...snapshots: ReturnType<typeof snapshotOfDishes>[]
) {
  return snapshots.flatMap(snapshot => changesBetween(new Map(), snapshot, hlc(time, 0, device)));
}

describe('settle', () => {
  test('merges two dishes with the same name into the older one, which takes the kind it lacks', () => {
    const store = FieldStore.of([
      ...savedOn(
        PHONE,
        1,
        snapshotOfDishes([{ id: OLDER, name: 'Tortilla', ingredients: ['huevos'] }]),
      ),
      ...savedOn(
        LAPTOP,
        2,
        snapshotOfDishes([
          {
            id: NEWER,
            name: 'tortilla ',
            ingredients: ['patatas', 'huevo'],
            bannedAt: '2026-12-20T10:00:00.000Z',
            group: 'eggs-veg',
          },
        ]),
        snapshotOfDay({
          date: DATE,
          skipped: [NEWER],
          missingIngredients: [],
          meal: { dishId: NEWER, dishName: 'tortilla' },
        }),
      ),
    ]);

    settle(store, serverStamps());

    assert.deepEqual(dishesFrom(store), [
      {
        id: OLDER,
        name: 'Tortilla',
        ingredients: ['huevos', 'patatas'],
        bannedAt: '2026-12-20T10:00:00.000Z',
        group: 'eggs-veg',
      },
    ]);
    assert.equal(store.value(`dish/${NEWER}`, 'mergedInto'), OLDER);
    assert.deepEqual(dayFrom(store, DATE), {
      date: DATE,
      skipped: [OLDER],
      missingIngredients: [],
      meal: { dishId: OLDER, dishName: 'tortilla' },
    });
  });

  test('leaves a recipe book the domain accepts, and changes nothing the second time', () => {
    fc.assert(
      fc.property(dishesArbitrary, dishesArbitrary, dayArbitrary, (phone, laptop, day) => {
        const store = FieldStore.of([
          ...savedOn(PHONE, 1, snapshotOfDishes(phone), snapshotOfDay(day)),
          ...savedOn(LAPTOP, 2, snapshotOfDishes(renumbered(laptop))),
        ]);

        settle(store, serverStamps());

        const keys = storedDishes(store).map(({ key }) => key);

        assert.equal(new Set(keys).size, keys.length);
        assert.doesNotThrow(
          () =>
            new RecipeBook(
              RecipeBookId.generate(),
              dishesFrom(store).map(dish => Dish.fromPrimitives(dish)),
            ),
        );
        assert.deepEqual(settle(store, serverStamps()), []);
        for (const id of dayFrom(store, DATE).skipped) {
          assert.equal(store.value(`dish/${id}`, 'mergedInto'), null);
        }
      }),
    );
  });

  test('ends up with the same dishes and days whatever the order the changes came in', () => {
    fc.assert(
      fc.property(
        dishesArbitrary,
        dishesArbitrary,
        dayArbitrary,
        randomsArbitrary,
        (phone, laptop, day, randoms) => {
          const changes: FieldChange[] = [
            ...savedOn(PHONE, 1, snapshotOfDishes(phone), snapshotOfDay(day)),
            ...savedOn(LAPTOP, 2, snapshotOfDishes(renumbered(laptop))),
          ];
          const first = FieldStore.of(changes);
          const second = FieldStore.of(shuffled(changes, randoms));

          settle(first, serverStamps());
          settle(second, serverStamps());

          assert.deepEqual(dishesFrom(second), dishesFrom(first));
          assert.deepEqual(dayFrom(second, DATE), dayFrom(first, DATE));
        },
      ),
    );
  });

  test('keeps the name of the older dish as it was typed', () => {
    const store = FieldStore.of([
      ...savedOn(LAPTOP, 5, snapshotOfDishes([{ id: NEWER, name: 'PAELLA', ingredients: [] }])),
      ...savedOn(PHONE, 3, snapshotOfDishes([{ id: OLDER, name: 'Paella', ingredients: [] }])),
    ]);

    settle(store, serverStamps());

    assert.deepEqual(
      dishesFrom(store).map(({ name }) => name),
      ['Paella'],
    );
    assert.equal(DishName.fromString('PAELLA').key, DishName.fromString('Paella').key);
  });
});

/** The laptop's dishes, with ids of their own, so that only their names can clash with the phone's. */
function renumbered<T extends { id: string }>(dishes: readonly T[]): T[] {
  return dishes.map(dish => ({ ...dish, id: dish.id.replace(/^./, 'e') }));
}
