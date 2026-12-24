import type { TFunction } from 'i18next';

import { type DishId, MealDay, type MealHistory } from '@meal-today/meals-domain';

/** "Never", "yesterday" or "12 days ago", for the last time a dish was eaten before today. */
export function lastEaten(t: TFunction, history: MealHistory, id: DishId, date: MealDay): string {
  const days = history.daysSinceEaten(id, date);

  if (days === undefined) {
    return t('when.never');
  }

  return days === 1 ? t('when.yesterday') : t('when.daysAgo', { count: days });
}

/** «Thursday 24»; in the middle of a sentence, «jueves 24» where the language writes it so. */
export function dayName(language: string, date: MealDay, isInSentence = false): string {
  const [year, month, day] = date.toPrimitives().split('-').map(Number);
  // Weekday, then day, in every language: with only these two, Intl gives «24 Thursday» in English.
  const parts = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).formatToParts(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  const part = (type: string) => parts.find(each => each.type === type)?.value ?? '';
  const name = `${part('weekday')} ${part('day')}`;

  return isInSentence ? name : name.charAt(0).toUpperCase() + name.slice(1);
}

/** How far ahead a day can be planned. */
export const PLANNING_DAYS = 13;

/** The day asked for in a link, if it is one that can be planned: today or one to come, not too far. */
export function plannedDay(value: string | null, today: MealDay): MealDay | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return undefined;
  }
  try {
    const date = MealDay.fromString(value);

    return date.isBefore(today) || today.plusDays(PLANNING_DAYS).isBefore(date) ? undefined : date;
  } catch {
    return undefined;
  }
}

/** The week a day is in, from Monday to Sunday. */
export function weekOf(date: MealDay): MealDay[] {
  const [year, month, day] = date.toPrimitives().split('-').map(Number);
  const weekday = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)).getUTCDay();
  const monday = date.plusDays(-((weekday + 6) % 7));

  return Array.from({ length: 7 }, (_, index) => monday.plusDays(index));
}
