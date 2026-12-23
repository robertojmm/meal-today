import { type Clock, type UnitOfWork, UseCase } from '@meal-today/domain-driven-design-application';
import { DomainException } from '@meal-today/domain-driven-design-domain';
import {
  type FieldChange,
  FieldStore,
  Hlc,
  personalStore,
  settle,
  toFamily,
} from '@meal-today/meals-sync';

import type { FamilyRepository } from '../ports/family-repository';
import type { FieldRepository } from '../ports/field-repository';
import { isValidChange } from '../services/check-change';
import { type FieldKey, keyOf, latestOf, serverStamps } from '../services/stored-fields';

export const MAX_CHANGES_AT_ONCE = 500;
/** How far ahead of the server a device may stamp; any further, and it would win every conflict. */
export const CLOCK_TOLERANCE_IN_MS = 60_000;

export type ChangeOutcome =
  | { status: 'accepted' }
  | { status: 'superseded' }
  | { status: 'rejected'; reason: 'invalid' | 'clock-ahead' };

export interface PushChangesInput {
  userId: string;
  changes: readonly FieldChange[];
}

export interface PushedChanges {
  /** One for each change, in the same order. */
  results: ChangeOutcome[];
  /** So that a device whose clock is ahead can stamp its changes again. */
  serverTime: number;
}

/**
 * Keeps the changes a device made in the fields of its family, each checked by the domain and kept
 * only if it is the latest of its field. Then settles what the changes may have left, such as two
 * dishes with the same name. Sending a change again is harmless: it is already there, so it is
 * superseded. Each change is checked as the person sees the family: with their bans, not the others'.
 */
export class PushChangesUseCase extends UseCase<PushChangesInput, PushedChanges> {
  constructor(
    private readonly fields: FieldRepository,
    private readonly families: FamilyRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {
    super();
  }

  execute({ userId, changes }: PushChangesInput): Promise<PushedChanges> {
    return this.uow.run(async () => {
      const familyId = await this.families.familyOf(userId);
      const account = await this.fields.lock(familyId);
      const store = FieldStore.of(await this.fields.findAll(familyId));
      const seen = personalStore(store, userId);
      const now = this.clock.now().getTime();
      const touched = new Map<string, FieldKey>();

      const results = changes.map((change): ChangeOutcome => {
        const hlc = readHlc(change.hlc);

        if (!hlc) {
          return { status: 'rejected', reason: 'invalid' };
        }
        if (hlc.isAheadOf(now, CLOCK_TOLERANCE_IN_MS)) {
          return { status: 'rejected', reason: 'clock-ahead' };
        }
        if (!isValidChange(seen, change, account.shoppingListId)) {
          return { status: 'rejected', reason: 'invalid' };
        }
        const kept = toFamily(change, userId);
        if (!store.apply(kept)) {
          return { status: 'superseded' };
        }
        seen.apply(change);
        touched.set(keyOf(kept), kept);

        return { status: 'accepted' };
      });

      if (touched.size > 0) {
        for (const change of settle(store, serverStamps(store, now))) {
          touched.set(keyOf(change), change);
        }
        await this.fields.save(familyId, latestOf(store, touched.values()));
      }

      return { results, serverTime: now };
    });
  }
}

function readHlc(text: string): Hlc | undefined {
  try {
    return Hlc.fromString(text);
  } catch (error) {
    if (error instanceof DomainException) {
      return undefined;
    }

    throw error;
  }
}
