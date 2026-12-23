import Dexie, { type Table } from 'dexie';

import type {
  DayPrimitives,
  DishPrimitives,
  ShoppingListPrimitives,
} from '@meal-today/meals-domain';

export interface Setting {
  key: string;
  value: string;
}

/** Everything is kept on the device for now: no account is needed to use the app. */
export class MealsDatabase extends Dexie {
  readonly dishes!: Table<DishPrimitives, string>;
  readonly days!: Table<DayPrimitives, string>;
  readonly shoppingLists!: Table<ShoppingListPrimitives, string>;
  readonly settings!: Table<Setting, string>;

  constructor(name = 'meal-today') {
    super(name);
    this.version(1).stores({
      dishes: 'id',
      days: 'date',
      shoppingLists: 'id',
      settings: 'key',
    });
  }
}
