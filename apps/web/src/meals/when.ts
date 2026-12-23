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
  const name = new Intl.DateTimeFormat(language, {
    weekday: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1));

  return name.charAt(0).toUpperCase() + name.slice(1);
}
