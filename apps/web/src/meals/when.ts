import type { TFunction } from 'i18next';

import type { DishId, MealDay, MealHistory } from '@meal-today/meals-domain';

/** "Never", "yesterday" or "12 days ago", for the last time a dish was eaten before today. */
export function lastEaten(t: TFunction, history: MealHistory, id: DishId, date: MealDay): string {
  const days = history.daysSinceEaten(id, date);

  if (days === undefined) {
    return t('when.never');
  }

  return days === 1 ? t('when.yesterday') : t('when.daysAgo', { count: days });
}

export function dayName(language: string, date: MealDay): string {
  const [year, month, day] = date.toPrimitives().split('-').map(Number);
  // Weekday, then day, in every language: with only these two, Intl gives «24 Thursday» in English.
  const parts = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).formatToParts(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));
  const part = (type: string) => parts.find(each => each.type === type)?.value ?? '';
  const name = `${part('weekday')} ${part('day')}`;

  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** The week a day is in, from Monday to Sunday. */
export function weekOf(date: MealDay): MealDay[] {
  const [year, month, day] = date.toPrimitives().split('-').map(Number);
  const weekday = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)).getUTCDay();
  const monday = date.plusDays(-((weekday + 6) % 7));

  return Array.from({ length: 7 }, (_, index) => monday.plusDays(index));
}
