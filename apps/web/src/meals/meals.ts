import { useSuspenseQuery } from '@tanstack/react-query';

import { MealDay } from '@meal-today/meals-domain';

import { queryClient } from '../api/query-client';
import { MealsDatabase } from './device/meals-database';
import { MealsStore } from './device/meals-store';
import { STARTER_PACK } from './starter-pack';
import { syncSoon } from './sync';

export const mealsDatabase = new MealsDatabase();
export const mealsStore = new MealsStore(mealsDatabase);

let started: Promise<void> | undefined;

/** Opens the recipe book, with the starter pack in the user's language on the first launch. */
export function startMeals(language: string | undefined): Promise<void> {
  started ??= mealsStore.start(STARTER_PACK[language === 'es' ? 'es' : 'en']);

  return started;
}

const ready = () => started ?? startMeals(undefined);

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

  await queryClient.invalidateQueries({ queryKey: MEALS });
  syncSoon();

  return result;
}
