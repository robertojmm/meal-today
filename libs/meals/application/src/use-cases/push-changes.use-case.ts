import { type Clock, type UnitOfWork, UseCase } from '@meal-today/domain-driven-design-application';
import { DomainException } from '@meal-today/domain-driven-design-domain';
import {
  type FieldChange,
  FieldStore,
  Hlc,
  HybridClock,
  SERVER_DEVICE_ID,
  settle,
} from '@meal-today/meals-sync';

import type { FieldRepository } from '../ports/field-repository';
import { isValidChange } from '../services/check-change';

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
 * Keeps the changes a device made, each checked by the domain and kept only if it is the latest of its
 * field. Then settles what the changes may have left, such as two dishes with the same name. Sending a
 * change again is harmless: it is already there, so it is superseded.
 */
export class PushChangesUseCase extends UseCase<PushChangesInput, PushedChanges> {
  constructor(
    private readonly fields: FieldRepository,
    private readonly uow: UnitOfWork,
    private readonly clock: Clock,
  ) {
    super();
  }

  execute({ userId, changes }: PushChangesInput): Promise<PushedChanges> {
    return this.uow.run(async () => {
      const account = await this.fields.lock(userId);
      const store = FieldStore.of(await this.fields.findAll(userId));
      const now = this.clock.now().getTime();
      const touched = new Map<string, { record: string; field: string }>();

      const results = changes.map((change): ChangeOutcome => {
        const hlc = readHlc(change.hlc);

        if (!hlc) {
          return { status: 'rejected', reason: 'invalid' };
        }
        if (hlc.isAheadOf(now, CLOCK_TOLERANCE_IN_MS)) {
          return { status: 'rejected', reason: 'clock-ahead' };
        }
        if (!isValidChange(store, change, account.shoppingListId)) {
          return { status: 'rejected', reason: 'invalid' };
        }
        if (!store.apply(change)) {
          return { status: 'superseded' };
        }
        touched.set(keyOf(change), change);

        return { status: 'accepted' };
      });

      if (touched.size > 0) {
        for (const change of settle(store, serverStamps(store, now))) {
          touched.set(keyOf(change), change);
        }
        await this.fields.save(
          userId,
          [...touched.values()].map(({ record, field }) => {
            const { value, hlc } = store.get(record, field) as {
              value: FieldChange['value'];
              hlc: string;
            };

            return { record, field, value, hlc };
          }),
        );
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

function keyOf({ record, field }: { record: string; field: string }): string {
  return `${record}\n${field}`;
}

/** Stamps of the server, after every change it knows of. */
function serverStamps(store: FieldStore, now: number): () => string {
  const clock = new HybridClock(SERVER_DEVICE_ID, () => now);

  for (const { hlc } of store.changes()) {
    clock.receive(Hlc.fromString(hlc));
  }

  return () => clock.tick().toPrimitives();
}
