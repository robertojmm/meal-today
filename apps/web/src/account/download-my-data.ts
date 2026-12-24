import type { FamilyView } from '@meal-today/meals-application';

import { getJson } from '../api/client';
import { mealsDatabase, startMeals } from '../meals/meals';
import { syncNow } from '../meals/sync';
import type { Profile } from '../profile/remembered-profile';
import { saveFile } from './api';
import { myData, type Person } from './my-data';

const orNothing = <T>(promise: Promise<T>) => promise.catch(() => undefined);

/** Syncs first, so that the file has what the account has, and saves it as JSON. */
export async function downloadMyData(person: Person): Promise<void> {
  await startMeals();
  await syncNow();
  const [profile, family] = await Promise.all([
    orNothing(getJson<Profile>('account/profile')),
    orNothing(getJson<FamilyView>('family')),
  ]);
  const data = await myData(mealsDatabase, person, { profile, family });
  const date = data.exportedAt.slice(0, 10);

  saveFile(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    `meal-today-${person.username}-${date}.json`,
  );
}
