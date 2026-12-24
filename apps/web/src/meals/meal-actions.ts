import {
  Day,
  type DayPrimitives,
  Dish,
  DishGroup,
  type DishGroupKey,
  DishId,
  DishName,
  type DishPrimitives,
  Ingredient,
  type MealDay,
  ShoppingList,
  type ShoppingListPrimitives,
} from '@meal-today/meals-domain';

import type { MealsStore } from './device/meals-store';
import type { PickedDish } from './dish-catalogue';
import { change, mealsStore } from './meals';

/** How things were before a change to today's ideas, to put them back with "undo". */
export interface Snapshot {
  day: DayPrimitives;
  shoppingList: ShoppingListPrimitives;
  dish?: DishPrimitives;
}

export async function takeSnapshot(date: MealDay, dishId?: DishId): Promise<Snapshot> {
  const [day, list, book] = await Promise.all([
    mealsStore.day(date),
    mealsStore.shoppingList(),
    mealsStore.recipeBook(),
  ]);
  const dish = dishId && book.find(dishId);

  return {
    day: day.toPrimitives(),
    shoppingList: list.toPrimitives(),
    ...(dish && { dish: dish.toPrimitives() }),
  };
}

export function restoreSnapshot(snapshot: Snapshot): Promise<void> {
  return change(async store => {
    await store.saveDay(Day.fromPrimitives(snapshot.day));
    await store.saveShoppingList(ShoppingList.fromPrimitives(snapshot.shoppingList));

    if (snapshot.dish) {
      const dish = Dish.fromPrimitives(snapshot.dish);

      await store.changeRecipeBook(dish.id, book => book.withDish(dish));
    }
  });
}

const changeDay = (store: MealsStore, date: MealDay, work: (day: Day) => Day) =>
  store.day(date).then(day => store.saveDay(work(day)));

export const skipDish = (date: MealDay, id: DishId) =>
  change(store => changeDay(store, date, day => day.skipping(id)));

/** A missing ingredient rules out the dishes that need it today, and goes on the shopping list. */
export const missIngredient = (date: MealDay, name: string) =>
  change(async store => {
    const ingredient = Ingredient.fromName(name);

    await changeDay(store, date, day => day.missing(ingredient));
    await store.saveShoppingList((await store.shoppingList()).adding(ingredient));
  });

/** Said by mistake: it is in the kitchen after all, so it is not to buy either. */
export const haveIngredient = (date: MealDay, name: string) =>
  change(async store => {
    const ingredient = Ingredient.fromName(name);

    await changeDay(store, date, day => day.notMissing(ingredient));
    await store.saveShoppingList((await store.shoppingList()).removing(ingredient));
  });

/** Every dish skipped today comes back, for when nothing is left. */
export const forgetSkips = (date: MealDay) =>
  change(store => changeDay(store, date, day => day.forgettingSkips()));

export const craveIngredient = (date: MealDay, name: string) =>
  change(store => changeDay(store, date, day => day.cravingFor(Ingredient.fromName(name))));

export const stopCraving = (date: MealDay) =>
  change(store => changeDay(store, date, day => day.withoutCraving()));

export const craveGroup = (date: MealDay, group: DishGroupKey) =>
  change(store => changeDay(store, date, day => day.cravingForGroup(DishGroup.fromString(group))));

export const stopCravingGroup = (date: MealDay) =>
  change(store => changeDay(store, date, day => day.withoutCravingGroup()));

/** Both filters off: whatever there is. */
export const stopCravings = (date: MealDay) =>
  change(store => changeDay(store, date, day => day.withoutCraving().withoutCravingGroup()));

export const chooseDish = (date: MealDay, id: DishId) =>
  change(async store => {
    const dish = (await store.recipeBook()).get(id);

    await changeDay(store, date, day => day.choosing(dish));
  });

export const forgetMeal = (date: MealDay) =>
  change(store => changeDay(store, date, day => day.withoutMeal()));

export const banDish = (id: DishId) =>
  change(store =>
    store.changeRecipeBook(id, book => book.withDish(book.get(id).banned(new Date()))),
  );

export const unbanDish = (id: DishId) =>
  change(store => store.changeRecipeBook(id, book => book.withDish(book.get(id).unbanned())));

/** Every dish turned down comes back, in one go. */
export const unbanAll = () =>
  change(async store => {
    for (const dish of (await store.recipeBook()).banned) {
      await store.changeRecipeBook(dish.id, book => book.withDish(book.get(dish.id).unbanned()));
    }
  });

export interface DishInput {
  id?: string;
  name: string;
  ingredients: readonly string[];
  group?: DishGroupKey;
}

/** Adds a dish or changes one; the recipe book refuses a name another dish already has. */
export const saveDish = ({ id, name, ingredients, group }: DishInput) =>
  change(async store => {
    const dishId = id ? DishId.fromString(id) : DishId.generate();
    const book = await store.changeRecipeBook(dishId, current => {
      const before = current.find(dishId);
      const dish = new Dish(
        dishId,
        DishName.fromString(name),
        ingredients.map(Ingredient.fromName),
        before?.bannedAt,
        group ? DishGroup.fromString(group) : undefined,
      );

      return current.withDish(dish);
    });

    return book.get(dishId);
  });

/** Dishes picked from the catalogue; those already in the recipe book are left out. */
export const addFromCatalogue = (picked: readonly PickedDish[]) =>
  change(store => store.addDishes(picked));

/** The first launch is over without picking anything. */
export const skipWelcome = () => change(store => store.welcome());

export const deleteDish = (id: DishId) =>
  change(store => store.changeRecipeBook(id, book => book.withoutDish(id)));

const changeList = (store: MealsStore, work: (list: ShoppingList) => ShoppingList) =>
  store.shoppingList().then(list => store.saveShoppingList(work(list)));

/** Bought: crossed out, and no longer missing today. */
export const tickItem = (date: MealDay, name: string) =>
  change(async store => {
    const ingredient = Ingredient.fromName(name);

    await changeList(store, list => list.ticking(ingredient));
    await changeDay(store, date, day => day.notMissing(ingredient));
  });

export const untickItem = (name: string) =>
  change(store => changeList(store, list => list.unticking(Ingredient.fromName(name))));

export const addToShoppingList = (name: string) =>
  change(store => changeList(store, list => list.adding(Ingredient.fromName(name))));

export const removeFromShoppingList = (name: string) =>
  change(store => changeList(store, list => list.removing(Ingredient.fromName(name))));

export const clearBought = () => change(store => changeList(store, list => list.clearingBought()));
