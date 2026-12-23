import { type FieldChange, FieldStore } from './field-store';

const BANNED_AT = 'bannedAt';
const OF = `${BANNED_AT}/`;

/** Whether a field of a dish holds a ban: a device's plain one, or one person's in a family. */
export function isBan(field: string): boolean {
  return field === BANNED_AT || field.startsWith(OF);
}

/**
 * A change from a device as a family keeps it: a ban becomes the ban of whoever made it, since each
 * person's bans are their own.
 */
export function toFamily(change: FieldChange, userId: string): FieldChange {
  return change.field === BANNED_AT && change.record.startsWith('dish/')
    ? { ...change, field: OF + userId }
    : change;
}

/**
 * A field of a family as one person's devices see it: their own ban as the plain one, and nothing of
 * other people's bans.
 */
export function toPerson(change: FieldChange, userId: string): FieldChange | undefined {
  if (!change.field.startsWith(OF)) {
    return change;
  }

  return change.field === OF + userId ? { ...change, field: BANNED_AT } : undefined;
}

export function personalStore(store: FieldStore, userId: string): FieldStore {
  return FieldStore.of(
    store.changes().flatMap(change => {
      const seen = toPerson(change, userId);

      return seen ? [seen] : [];
    }),
  );
}
