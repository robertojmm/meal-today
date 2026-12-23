import type { FieldChange } from '@meal-today/meals-sync';

/** What the server keeps about the sync of one family, besides its fields. */
export interface SyncAccount {
  /** The last sequence number given to a field of the family. */
  seq: number;
  recipeBookId: string;
  shoppingListId: string;
}

export interface NumberedChange {
  seq: number;
  change: FieldChange;
}

/** The fields of every family, each with the sequence number of its last change. */
export abstract class FieldRepository {
  /**
   * Locks the family until the end of the unit of work, so that two pushes to it never
   * interleave. Creates it on its first sync, with new ids for its recipe book and shopping list.
   */
  abstract lock(familyId: string): Promise<SyncAccount>;

  /** The family as it is, creating it on its first sync, without locking it. */
  abstract findOrCreate(familyId: string): Promise<SyncAccount>;

  abstract findAll(familyId: string): Promise<FieldChange[]>;

  /** Keeps the fields as they are now, numbering them after the last sequence number of the family. */
  abstract save(familyId: string, changes: readonly FieldChange[]): Promise<void>;

  abstract findSince(familyId: string, seq: number, limit: number): Promise<NumberedChange[]>;
}
