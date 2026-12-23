import { Query } from '@meal-today/domain-driven-design-application';
import { type FieldChange, toPerson } from '@meal-today/meals-sync';

import type { FamilyRepository } from '../ports/family-repository';
import type { FieldRepository } from '../ports/field-repository';

export const MAX_CHANGES_PER_PULL = 1_000;

export interface PullChangesInput {
  userId: string;
  since: number;
}

export interface PulledChanges {
  /** The latest value of each field changed after the cursor, emptied ones included. */
  changes: FieldChange[];
  /** Where to start the next pull. */
  cursor: number;
  hasMore: boolean;
  /** The family the fields belong to. When it changes, a device pulls everything again. */
  familyId: string;
  /** The ids of the family, which a device adopts when it signs in. */
  recipeBookId: string;
  shoppingListId: string;
}

export class PullChangesQuery extends Query<PullChangesInput, PulledChanges> {
  constructor(
    private readonly fields: FieldRepository,
    private readonly families: FamilyRepository,
    private readonly maxChanges = MAX_CHANGES_PER_PULL,
  ) {
    super();
  }

  async execute({ userId, since }: PullChangesInput): Promise<PulledChanges> {
    const familyId = await this.families.familyOf(userId);
    const { recipeBookId, shoppingListId } = await this.fields.findOrCreate(familyId);
    const found = await this.fields.findSince(familyId, since, this.maxChanges + 1);
    const page = found.slice(0, this.maxChanges);

    return {
      // The bans of the others are left out, but the cursor still moves past them.
      changes: page.flatMap(({ change }) => toPerson(change, userId) ?? []),
      cursor: page.at(-1)?.seq ?? since,
      hasMore: found.length > page.length,
      familyId,
      recipeBookId,
      shoppingListId,
    };
  }
}
