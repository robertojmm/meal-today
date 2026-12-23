import type { FieldChange } from '@meal-today/meals-sync';

/** What the server keeps about the sync of one account, besides its fields. */
export interface SyncAccount {
  /** The last sequence number given to a field of the account. */
  seq: number;
  recipeBookId: string;
  shoppingListId: string;
}

export interface NumberedChange {
  seq: number;
  change: FieldChange;
}

/** The fields of every account, each with the sequence number of its last change. */
export abstract class FieldRepository {
  /**
   * Locks the account until the end of the unit of work, so that two pushes of the same user never
   * interleave. Creates it on its first sync, with new ids for its recipe book and shopping list.
   */
  abstract lock(userId: string): Promise<SyncAccount>;

  /** The account as it is, creating it on its first sync, without locking it. */
  abstract findOrCreate(userId: string): Promise<SyncAccount>;

  abstract findAll(userId: string): Promise<FieldChange[]>;

  /** Keeps the fields as they are now, numbering them after the last sequence number of the account. */
  abstract save(userId: string, changes: readonly FieldChange[]): Promise<void>;

  abstract findSince(userId: string, seq: number, limit: number): Promise<NumberedChange[]>;
}
