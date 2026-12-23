import Dexie, { type Table } from 'dexie';

import type {
  DayPrimitives,
  DishPrimitives,
  ShoppingListPrimitives,
} from '@meal-today/meals-domain';
import type { FieldChange } from '@meal-today/meals-sync';

export interface Setting {
  key: string;
  value: string;
}

/**
 * Everything is kept on the device, so no account is needed to use the app. The aggregates are what
 * the screens read; the fields, with the HLC of their last change, are what is synchronised, and the
 * outbox holds the latest change of each field not yet pushed.
 */
export class MealsDatabase extends Dexie {
  readonly dishes!: Table<DishPrimitives, string>;
  readonly days!: Table<DayPrimitives, string>;
  readonly shoppingLists!: Table<ShoppingListPrimitives, string>;
  readonly settings!: Table<Setting, string>;
  readonly fields!: Table<FieldChange, [string, string]>;
  readonly outbox!: Table<FieldChange, [string, string]>;

  constructor(name = 'meal-today') {
    super(name);
    this.version(1).stores({
      dishes: 'id',
      days: 'date',
      shoppingLists: 'id',
      settings: 'key',
    });
    this.version(2).stores({
      fields: '[record+field]',
      outbox: '[record+field]',
    });
  }

  /** Every table, for the writes that keep the aggregates and their fields together. */
  get everything() {
    return [this.dishes, this.days, this.shoppingLists, this.settings, this.fields, this.outbox];
  }
}
