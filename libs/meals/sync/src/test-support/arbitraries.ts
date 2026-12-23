import * as fc from 'fast-check';

import { Uuid } from '@meal-today/domain-driven-design-domain';
import {
  Day,
  type DayPrimitives,
  DISH_GROUPS,
  Dish,
  DishName,
  type DishPrimitives,
  Ingredient,
  type ShoppingListPrimitives,
} from '@meal-today/meals-domain';

import type { FieldChange } from '../field-store';
import { Hlc } from '../hlc';

// Small pools, so that generated values meet often: the same dish, the same name, the same field.
export const DISH_IDS = [
  '3f2b6c1e-8a4d-4c2e-9b1a-0d5e7f6a8b11',
  '7a9c2d4e-1b3f-4e5a-8c6d-2f4a6b8c0d22',
  'b1c3d5e7-2a4b-4c6d-8e0f-1a3b5c7d9e33',
  'c4e6a8b0-3d5f-4a7b-9c1d-3e5f7a9b1c44',
  'd7f9b1c3-4e6a-4b8c-8d2e-4f6a8b0c2d55',
];
export const DEVICE_IDS = [
  'aaaaaaaa-1111-4111-8111-111111111111',
  'bbbbbbbb-2222-4222-8222-222222222222',
];
const NAMES = ['Tortilla', 'tortilla', 'Lentejas', 'Paella', 'Pisto', 'Lentejas '];
const INGREDIENTS = ['huevos', 'patatas', 'cebolla', 'arroz', 'tomate', 'huevo'];
const DATE = '2026-12-23';

export function hlc(time: number, counter: number, deviceId: string): string {
  return new Hlc({ time, counter, deviceId: Uuid.fromString(deviceId) }).toPrimitives();
}

export const hlcArbitrary = fc
  .record({
    time: fc.integer({ min: 1, max: 50 }),
    counter: fc.integer({ min: 0, max: 3 }),
    deviceId: fc.constantFrom(...DEVICE_IDS),
  })
  .map(({ time, counter, deviceId }) => hlc(time, counter, deviceId));

/** Changes of random fields, never two with the same HLC for the same field, as real devices make them. */
export const changesArbitrary = fc.uniqueArray(
  fc.record({
    record: fc.constantFrom(
      `dish/${DISH_IDS[0]}`,
      `dish/${DISH_IDS[1]}`,
      `day/${DATE}`,
      'shopping/tomate',
    ),
    field: fc.constantFrom(
      'name',
      'ingredients',
      'deleted',
      `skipped/${DISH_IDS[0]}`,
      'meal',
      'listed',
    ),
    value: fc.oneof(
      fc.constant(null),
      fc.boolean(),
      fc.constantFrom(...NAMES),
      fc.subarray(INGREDIENTS),
    ),
    hlc: hlcArbitrary,
  }) as fc.Arbitrary<FieldChange>,
  { selector: ({ record, field, hlc }) => `${record}|${field}|${hlc}`, maxLength: 30 },
);

const ingredientsArbitrary = fc
  .subarray(INGREDIENTS)
  .map(names =>
    names.filter((name, index) => names.findIndex(other => sameIngredient(other, name)) === index),
  );

export const dishArbitrary: fc.Arbitrary<DishPrimitives> = fc
  .record(
    {
      id: fc.constantFrom(...DISH_IDS),
      name: fc.constantFrom(...NAMES),
      ingredients: ingredientsArbitrary,
      bannedAt: fc.constantFrom('2026-12-01T10:00:00.000Z', '2026-12-02T10:00:00.000Z'),
      group: fc.constantFrom(...DISH_GROUPS),
    },
    { requiredKeys: ['id', 'name', 'ingredients'] },
  )
  .map(dish => Dish.fromPrimitives(dish).toPrimitives());

/** A recipe book as the domain allows it: ids and names unique. */
export const dishesArbitrary = fc
  .uniqueArray(dishArbitrary, {
    selector: dish => dish.id,
    maxLength: DISH_IDS.length,
  })
  .map(dishes =>
    dishes.filter(
      (dish, index) =>
        dishes.findIndex(
          other => DishName.fromString(other.name).key === DishName.fromString(dish.name).key,
        ) === index,
    ),
  );

export const dayArbitrary: fc.Arbitrary<DayPrimitives> = fc
  .record(
    {
      date: fc.constant(DATE),
      skipped: fc.subarray(DISH_IDS),
      missingIngredients: ingredientsArbitrary,
      meal: fc.record({
        dishId: fc.constantFrom(...DISH_IDS),
        dishName: fc.constantFrom(...NAMES),
      }),
      craving: fc.constantFrom(...INGREDIENTS),
      cravingGroup: fc.constantFrom(...DISH_GROUPS),
    },
    { requiredKeys: ['date', 'skipped', 'missingIngredients'] },
  )
  .map(day => Day.fromPrimitives(day).toPrimitives());

export const shoppingListArbitrary: fc.Arbitrary<ShoppingListPrimitives> =
  ingredientsArbitrary.chain(names =>
    fc.tuple(...names.map(() => fc.boolean())).map(bought => ({
      id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c66',
      items: names.map((ingredient, index) => ({ ingredient, bought: bought[index] ?? false })),
    })),
  );

function sameIngredient(a: string, b: string): boolean {
  return Ingredient.fromName(a).isSameAs(Ingredient.fromName(b));
}

/** Shuffles, using a list of random numbers drawn by fast-check, so that failures can be replayed. */
export function shuffled<T>(items: readonly T[], randoms: readonly number[]): T[] {
  const result = [...items];

  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor((randoms[index % randoms.length] ?? 0) * (index + 1));
    [result[index], result[other]] = [result[other] as T, result[index] as T];
  }

  return result;
}

export const randomsArbitrary = fc.array(fc.double({ min: 0, max: 0.999, noNaN: true }), {
  minLength: 1,
  maxLength: 20,
});
