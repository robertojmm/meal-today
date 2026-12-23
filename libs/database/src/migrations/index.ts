import type { Migration } from 'kysely/migration';

import * as betterAuth from './001_better_auth';
import * as adminAccount from './002_admin_account';
import * as recoveryCodes from './003_recovery_codes';
import * as mealSync from './004_meal_sync';
import * as profiles from './005_profiles';
import * as families from './006_families';

/** Listed here, rather than read from the disk, because Vercel only deploys the files we import. */
export const MIGRATIONS: Record<string, Migration> = {
  '001_better_auth': betterAuth,
  '002_admin_account': adminAccount,
  '003_recovery_codes': recoveryCodes,
  '004_meal_sync': mealSync,
  '005_profiles': profiles,
  '006_families': families,
};
