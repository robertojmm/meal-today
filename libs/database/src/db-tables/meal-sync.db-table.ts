import { ColumnType } from 'kysely';

export interface MealSyncTable {
  mealSyncState: MealSyncStateTuple;
  mealField: MealFieldTuple;
}

export interface MealSyncStateTuple {
  familyId: string;
  seq: ColumnType<number, number | undefined, number>;
  recipeBookId: string;
  shoppingListId: string;
}

export interface MealFieldTuple {
  familyId: string;
  record: string;
  field: string;
  /** Read back as JSON; written as JSON text. `null` when the field is not there. */
  value: ColumnType<unknown, string | null, string | null>;
  hlc: string;
  seq: number;
  changedAt: ColumnType<Date, Date | undefined, Date>;
}
