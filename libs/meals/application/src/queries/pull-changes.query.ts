import { Query } from '@meal-today/domain-driven-design-application';
import type { FieldChange } from '@meal-today/meals-sync';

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
  /** The ids of the account, which a device adopts when it signs in. */
  recipeBookId: string;
  shoppingListId: string;
}

export class PullChangesQuery extends Query<PullChangesInput, PulledChanges> {
  constructor(
    private readonly fields: FieldRepository,
    private readonly maxChanges = MAX_CHANGES_PER_PULL,
  ) {
    super();
  }

  async execute({ userId, since }: PullChangesInput): Promise<PulledChanges> {
    const { recipeBookId, shoppingListId } = await this.fields.findOrCreate(userId);
    const found = await this.fields.findSince(userId, since, this.maxChanges + 1);
    const page = found.slice(0, this.maxChanges);

    return {
      changes: page.map(({ change }) => change),
      cursor: page.at(-1)?.seq ?? since,
      hasMore: found.length > page.length,
      recipeBookId,
      shoppingListId,
    };
  }
}
