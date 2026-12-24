import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import * as fc from 'fast-check';

import { Day } from '../entities/day.aggregate';
import { Dish } from '../entities/dish.entity';
import { RecipeBook } from '../entities/recipe-book';
import { DishGroup } from '../value-objects/dish-group.value-object';
import { Ingredient } from '../value-objects/ingredient.value-object';
import { MealDay } from '../value-objects/meal-day.value-object';
import { RecipeBookId } from '../value-objects/recipe-book-id.value-object';
import { MealHistory } from './meal-history';
import { FULL_WEIGHT_AFTER_DAYS, MIN_WEIGHT, SuggestionDeck } from './suggestion-deck';

const TODAY = MealDay.fromString('2026-12-23');
const PANTRY = ['huevo', 'patata', 'arroz', 'pollo', 'tomate', 'pasta', 'queso', 'lechuga'];

const today = () => new Day(TODAY);
const ateDaysAgo = (days: number, dish: Dish) => new Day(TODAY.plusDays(-days)).choosing(dish);
const names = (deck: SuggestionDeck) => deck.dishes.map(dish => dish.name.value);
const deckOf = (dishes: Dish[], day = today(), past: Day[] = [], seed?: string) =>
  new SuggestionDeck(
    new RecipeBook(RecipeBookId.generate(), dishes),
    day,
    new MealHistory(past),
    seed,
  );

const omelette = Dish.create('Tortilla', ['huevo', 'patata']);
const rice = Dish.create('Arroz con pollo', ['arroz', 'pollo']);
const salad = Dish.create('Ensalada', ['lechuga', 'tomate']);

describe('SuggestionDeck', () => {
  test('deals every dish that can be cooked today', () => {
    assert.deepEqual(names(deckOf([omelette, rice, salad])).sort(), [
      'Arroz con pollo',
      'Ensalada',
      'Tortilla',
    ]);
  });

  test('leaves out banned and skipped dishes, and those that need something missing', () => {
    const day = today().skipping(rice.id).missing(Ingredient.fromName('Huevos'));

    assert.deepEqual(
      names(deckOf([omelette, rice, salad, Dish.create('Hígado').banned(new Date())], day)),
      ['Ensalada'],
    );
  });

  test("leaves out today's meal, so as to change it", () => {
    assert.equal(
      names(deckOf([omelette, rice], today().choosing(omelette))).includes('Tortilla'),
      false,
    );
  });

  test('leaves out what was eaten in the last two days, unless nothing else is left', () => {
    const past = [ateDaysAgo(1, omelette), ateDaysAgo(2, rice), ateDaysAgo(3, salad)];

    assert.deepEqual(names(deckOf([omelette, rice, salad], today(), past)), ['Ensalada']);
    assert.deepEqual(
      names(deckOf([omelette, rice, salad], today().skipping(salad.id), past)).sort(),
      ['Arroz con pollo', 'Tortilla'],
    );
  });

  test('leaves out what is planned for the next two days, and around a day being planned', () => {
    const tomorrow = new Day(TODAY.plusDays(1)).choosing(omelette);
    const later = new Day(TODAY.plusDays(4)).choosing(rice);

    assert.deepEqual(names(deckOf([omelette, rice, salad], today(), [tomorrow, later])).sort(), [
      'Arroz con pollo',
      'Ensalada',
    ]);
    // Planning Saturday: Friday's and Monday's dishes are too close, Wednesday's is not.
    const saturday = new Day(TODAY.plusDays(3));
    const around = [
      new Day(TODAY).choosing(salad),
      new Day(TODAY.plusDays(2)).choosing(omelette),
      new Day(TODAY.plusDays(5)).choosing(rice),
    ];
    assert.deepEqual(names(deckOf([omelette, rice, salad], saturday, around)), ['Ensalada']);
  });

  test('weighs dishes by how long ago they were eaten', () => {
    const deck = deckOf([omelette, rice, salad], today(), [
      ateDaysAgo(7, omelette),
      ateDaysAgo(60, rice),
    ]);

    assert.equal(deck.weightOf(omelette), 7 / FULL_WEIGHT_AFTER_DAYS);
    assert.equal(deck.weightOf(rice), 1);
    assert.equal(deck.weightOf(salad), 1);
    assert.equal(
      deckOf([omelette], today(), [ateDaysAgo(1, omelette)]).weightOf(omelette),
      MIN_WEIGHT,
    );
  });

  test('says why it is empty', () => {
    assert.equal(deckOf([omelette]).emptyReason, undefined);
    assert.equal(deckOf([]).emptyReason, 'no-dishes');
    assert.equal(deckOf([omelette.banned(new Date())]).emptyReason, 'all-banned');
    assert.equal(deckOf([omelette], today().skipping(omelette.id)).emptyReason, 'nothing-left');
    assert.equal(deckOf([]).next(), undefined);

    const cravingCheese = today().cravingFor(Ingredient.fromName('queso'));

    assert.equal(deckOf([omelette], cravingCheese).emptyReason, 'nothing-with-craving');
    assert.equal(
      deckOf([omelette], cravingCheese.skipping(omelette.id)).emptyReason,
      'nothing-left',
    );
  });

  test('deals only the dishes with the ingredient you crave, recent ones last of all', () => {
    const omeletteWithRice = Dish.create('Tortilla con arroz', ['huevo', 'arroz']);
    const day = today().cravingFor(Ingredient.fromName('Huevos'));

    assert.deepEqual(names(deckOf([omelette, rice, salad], day)), ['Tortilla']);
    assert.deepEqual(
      names(deckOf([omelette, omeletteWithRice, rice], day, [ateDaysAgo(1, omelette)])),
      ['Tortilla con arroz'],
    );
    assert.deepEqual(names(deckOf([omelette, rice], day, [ateDaysAgo(1, omelette)])), ['Tortilla']);
  });

  test('deals only the dishes of the kind you crave, and with the ingredient too if both', () => {
    const hake = Dish.create('Merluza con limón', ['merluza', 'limón'], 'fish');
    const cod = Dish.create('Bacalao con tomate', ['bacalao', 'tomate'], 'fish');
    const fishDay = today().cravingForGroup(DishGroup.fromString('fish'));

    assert.deepEqual(names(deckOf([omelette, hake, cod], fishDay)).sort(), [
      'Bacalao con tomate',
      'Merluza con limón',
    ]);
    assert.deepEqual(
      names(deckOf([omelette, hake, cod], fishDay.cravingFor(Ingredient.fromName('tomate')))),
      ['Bacalao con tomate'],
    );
    assert.equal(deckOf([omelette], fishDay).emptyReason, 'nothing-with-craving');
    assert.deepEqual(names(deckOf([omelette, hake], fishDay.withoutCravingGroup())).length, 2);
  });

  test('deals another order on another day', () => {
    const dishes = Array.from({ length: 12 }, (_, index) => Dish.create(`Plato ${index}`));
    const orders = new Set(
      ['2026-12-23', '2026-12-24', '2026-12-25'].map(date =>
        names(
          new SuggestionDeck(
            new RecipeBook(RecipeBookId.generate(), dishes),
            new Day(MealDay.fromString(date)),
            new MealHistory([]),
          ),
        ).join(),
      ),
    );

    assert.equal(orders.size, 3);
  });

  test('deals first, more often, the dishes not eaten for longer', () => {
    const fresh = Dish.create('Nunca comido');
    const recent = Dish.create('Comido hace 3 días');
    const deals = 2_000;
    let freshFirst = 0;

    for (let seed = 0; seed < deals; seed++) {
      const deck = deckOf([fresh, recent], today(), [ateDaysAgo(3, recent)], `seed-${seed}`);

      if (deck.next() === fresh) {
        freshFirst++;
      }
    }

    // With weights 1 and 3/14, the fresh dish comes first about 82% of the time.
    assert.ok(freshFirst / deals > 0.75 && freshFirst / deals < 0.89, `${freshFirst / deals}`);
  });
});

describe('SuggestionDeck, for any recipe book and day', () => {
  const scenario = fc
    .uniqueArray(
      fc.record({
        name: fc.string({ minLength: 1, maxLength: 12 }).filter(name => name.trim().length > 0),
        ingredients: fc.subarray(PANTRY),
        isBanned: fc.boolean(),
      }),
      { maxLength: 15, selector: ({ name }) => Dish.create(name).name.key },
    )
    .chain(specs => {
      const dishes = specs.map(({ name, ingredients, isBanned }) => {
        const dish = Dish.create(name, ingredients);

        return isBanned ? dish.banned(new Date()) : dish;
      });
      const available = dishes.filter(dish => !dish.isBanned);

      return fc.record({
        dishes: fc.constant(dishes),
        skipped: fc.subarray(dishes),
        missing: fc.subarray(PANTRY),
        meal:
          available.length > 0
            ? fc.option(fc.constantFrom(...available), { nil: undefined })
            : fc.constant(undefined),
        past:
          available.length > 0
            ? fc.array(
                fc.record({
                  daysAgo: fc.integer({ min: 1, max: 30 }),
                  dish: fc.constantFrom(...available),
                }),
                { maxLength: 10 },
              )
            : fc.constant<{ daysAgo: number; dish: Dish }[]>([]),
        seed: fc.string(),
      });
    })
    .map(({ dishes, skipped, missing, meal, past, seed }) => {
      let day = skipped.reduce((each, dish) => each.skipping(dish.id), today());
      day = missing.reduce((each, name) => each.missing(Ingredient.fromName(name)), day);
      day = meal ? day.choosing(meal) : day;
      const days = new Map(
        past.map(({ daysAgo, dish }) => [daysAgo, ateDaysAgo(daysAgo, dish)] as const),
      );

      return { dishes, day, past: [...days.values()], seed };
    });

  test('never deals a banned dish, a skipped one, one that needs something missing, or today’s meal', () => {
    fc.assert(
      fc.property(scenario, ({ dishes, day, past, seed }) => {
        for (const dish of deckOf(dishes, day, past, seed).dishes) {
          assert.ok(day.allows(dish));
          assert.equal(day.meal?.dishId.isEqualTo(dish.id) ?? false, false);
        }
      }),
    );
  });

  test('deals each dish at most once, and is only empty when nothing can be dealt', () => {
    fc.assert(
      fc.property(scenario, ({ dishes, day, past, seed }) => {
        const deck = deckOf(dishes, day, past, seed);
        const ids = deck.dishes.map(dish => dish.id.toPrimitives());
        const possible = dishes.filter(
          dish => day.allows(dish) && !day.meal?.dishId.isEqualTo(dish.id),
        );

        assert.equal(new Set(ids).size, ids.length);
        assert.equal(deck.isEmpty, possible.length === 0);
      }),
    );
  });

  test('deals the same order for the same seed, whatever the order of the recipe book', () => {
    fc.assert(
      fc.property(scenario, ({ dishes, day, past, seed }) => {
        const deck = deckOf(dishes, day, past, seed);
        const again = deckOf([...dishes].reverse(), day, past, seed);

        assert.deepEqual(names(again), names(deck));
      }),
    );
  });

  test('leaves the order of the rest as it was when a dish is skipped', () => {
    fc.assert(
      fc.property(scenario, ({ dishes, day, past, seed }) => {
        const deck = deckOf(dishes, day, past, seed);
        const first = deck.next();
        fc.pre(first !== undefined && deck.dishes.length > 1);
        const after = deckOf(dishes, day.skipping(first.id), past, seed);
        fc.pre(after.dishes.length === deck.dishes.length - 1);

        assert.deepEqual(names(after), names(deck).slice(1));
      }),
    );
  });
});
