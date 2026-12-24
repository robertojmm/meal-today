import type { FamilyView } from '@meal-today/meals-application';

import type { MealsDatabase } from '../meals/device/meals-database';
import type { Profile } from '../profile/remembered-profile';

export interface Person {
  id: string;
  username: string;
  createdAt?: Date | string;
}

/**
 * All we keep about someone, in a form they can read and take elsewhere: the right of access and to
 * portability. The device holds the same as the account once synced, each ban already the person's own.
 */
export async function myData(
  database: MealsDatabase,
  person: Person,
  account: { profile?: Profile; family?: FamilyView },
  now = new Date(),
) {
  const [dishes, days, shoppingLists] = await Promise.all([
    database.dishes.toArray(),
    database.days.toArray(),
    database.shoppingLists.toArray(),
  ]);

  return {
    app: 'Meal today',
    exportedAt: now.toISOString(),
    account: {
      id: person.id,
      username: person.username,
      createdAt: person.createdAt ? new Date(person.createdAt).toISOString() : undefined,
    },
    profile: account.profile,
    family: account.family?.members.map(({ userId, name }) => ({ userId, name })),
    dishes,
    days: days.sort((a, b) => a.date.localeCompare(b.date)),
    shoppingList: shoppingLists[0],
  };
}
