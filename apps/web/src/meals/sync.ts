import type { PulledChanges, PushedChanges } from '@meal-today/meals-application';

import { ApiError, getJson, isUnreachable, postJson } from '../api/client';
import { queryClient } from '../api/query-client';
import { authClient } from '../auth/auth-client';
import { readRememberedUser } from '../auth/remembered-user';
import { MealsSync, type SyncServer } from './device/meals-sync';
import { MEALS, mealsDatabase, startMeals } from './meals';

const AFTER_A_CHANGE_IN_MS = 3000;

const api: SyncServer = {
  push: changes => postJson<PushedChanges>('meals/sync/push', { changes }),
  pull: since => getJson<PulledChanges>(`meals/sync/pull?since=${since}`),
};

let sync: MealsSync | undefined;
let running: Promise<void> | undefined;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;

const isSignedIn = () => readRememberedUser(localStorage) !== null;

/** Syncs now, or once more as soon as the sync under way ends. Without an account, nothing. */
export function syncNow(): Promise<void> {
  clearTimeout(timer);
  if (!isSignedIn()) {
    return Promise.resolve();
  }
  if (running) {
    again = true;

    return running;
  }
  running = (async () => {
    do {
      again = false;
      await runOnce();
    } while (again);
  })().finally(() => {
    running = undefined;
  });

  return running;
}

/** A few seconds after a change, so that a burst of them goes in one push. */
export function syncSoon(): void {
  clearTimeout(timer);
  timer = setTimeout(syncNow, AFTER_A_CHANGE_IN_MS);
}

/** When the app opens, comes back to the screen, gets its connection back, or someone signs in. */
export function startSync(): void {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void syncNow();
    }
  });
  window.addEventListener('online', () => void syncNow());

  let userId: string | undefined;
  // Told the session at once, so this also syncs when the app opens signed in.
  authClient.$store.atoms.session.subscribe(({ data }) => {
    const signedIn = data?.user.id;

    if (signedIn && signedIn !== userId) {
      void syncNow();
    }
    userId = signedIn ?? undefined;
  });
}

async function runOnce(): Promise<void> {
  try {
    await startMeals(undefined);
    sync ??= new MealsSync(mealsDatabase, api);

    if (await sync.run()) {
      await queryClient.invalidateQueries({ queryKey: MEALS });
    }
  } catch (error) {
    // Offline, or signed out elsewhere: the outbox waits for the next time.
    if (!isUnreachable(error) && !(error instanceof ApiError && error.status === 401)) {
      console.warn('Could not sync', error);
    }
  }
}
