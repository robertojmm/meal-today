import { useSuspenseQuery } from '@tanstack/react-query';

import { MealDay } from '@meal-today/meals-domain';

import { queryClient } from '../api/query-client';
import { MealsDatabase } from './device/meals-database';
import { MealsStore } from './device/meals-store';
import { catalogueGroupOf } from './dish-catalogue';
import { syncSoon } from './sync';

export const mealsDatabase = new MealsDatabase();
export const mealsStore = new MealsStore(mealsDatabase);

let started: Promise<void> | undefined;

/** Gets the data on the device ready, once. */
export function startMeals(): Promise<void> {
  started ??= mealsStore.start().then(() => mealsStore.fillGroups(catalogueGroupOf));

  return started;
}

const ready = () => startMeals();

/** Empties the device, and gets it ready again for whoever comes next. */
export async function forgetMeals(): Promise<void> {
  await ready();
  await mealsStore.forget();
  started = undefined;
  await startMeals();
  queryClient.clear();
}

/** Today on this device, which starts at midnight wherever the user is. */
export function today(): MealDay {
  return MealDay.of(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export const MEALS = ['meals'] as const;

/** Data on the device needs no connection, and only changes when the app changes it. */
const ON_DEVICE = { networkMode: 'always', staleTime: Number.POSITIVE_INFINITY } as const;

export function useRecipeBook() {
  return useSuspenseQuery({
    ...ON_DEVICE,
    queryKey: [...MEALS, 'recipe-book'],
    queryFn: async () => {
      await ready();

      return mealsStore.recipeBook();
    },
  }).data;
}

export function useDay(date: MealDay) {
  return useSuspenseQuery({
    ...ON_DEVICE,
    queryKey: [...MEALS, 'day', date.toPrimitives()],
    queryFn: async () => {
      await ready();

      return mealsStore.day(date);
    },
  }).data;
}

/** Whether the first launch is over, so that the catalogue is not offered again. */
export function useIsWelcomed() {
  return useSuspenseQuery({
    ...ON_DEVICE,
    queryKey: [...MEALS, 'welcomed'],
    queryFn: async () => {
      await ready();

      return mealsStore.isWelcomed();
    },
  }).data;
}

export function useHistory() {
  return useSuspenseQuery({
    ...ON_DEVICE,
    queryKey: [...MEALS, 'history'],
    queryFn: async () => {
      await ready();

      return mealsStore.history();
    },
  }).data;
}

export function useShoppingList() {
  return useSuspenseQuery({
    ...ON_DEVICE,
    queryKey: [...MEALS, 'shopping-list'],
    queryFn: async () => {
      await ready();

      return mealsStore.shoppingList();
    },
  }).data;
}

/** Runs a change on the device, shows it everywhere, and soon sends it to the account. */
export async function change<T>(work: (store: MealsStore) => Promise<T>): Promise<T> {
  const result = await work(mealsStore);

  // Those not on screen too, so that the next screen does not start from what was before.
  await queryClient.invalidateQueries({ queryKey: MEALS, refetchType: 'all' });
  syncSoon();

  return result;
}
