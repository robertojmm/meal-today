import {
  type DayPrimitives,
  DishName,
  type DishPrimitives,
  Ingredient,
  type ShoppingListPrimitives,
} from '@meal-today/meals-domain';

import { type FieldStore, type Fields, type FieldValue, idOf, recordOf } from './field-store';

/** Records with their fields, as some aggregates look at one moment. */
export type Snapshot = Map<string, Fields>;

const SKIPPED = 'skipped/';
const MISSING = 'missing/';

// ---- From aggregates to fields ----

export function snapshotOfDishes(dishes: readonly DishPrimitives[]): Snapshot {
  return new Map(
    dishes.map(({ id, name, ingredients, bannedAt, group }) => [
      recordOf('dish', id),
      {
        created: true,
        name,
        ingredients: [...ingredients],
        bannedAt: bannedAt ?? null,
        group: group ?? null,
        deleted: null,
      },
    ]),
  );
}

export function snapshotOfDay({
  date,
  skipped,
  missingIngredients,
  meal,
  craving,
  cravingGroup,
}: DayPrimitives): Snapshot {
  const fields: Fields = {
    meal: meal ? { dishId: meal.dishId, dishName: meal.dishName } : null,
    craving: craving ?? null,
    cravingGroup: cravingGroup ?? null,
  };

  for (const id of skipped) {
    fields[SKIPPED + id] = true;
  }
  for (const name of missingIngredients) {
    fields[MISSING + Ingredient.fromName(name).key] = name;
  }

  return new Map([[recordOf('day', date), fields]]);
}

export function snapshotOfShoppingList({ items }: ShoppingListPrimitives): Snapshot {
  return new Map(
    items.map(({ ingredient, bought }) => [
      recordOf('shopping', Ingredient.fromName(ingredient).key),
      { listed: ingredient, bought: bought || null },
    ]),
  );
}

// ---- From fields back to aggregates ----

export interface StoredDish {
  dish: DishPrimitives;
  key: string;
  created: string;
}

/**
 * The dishes that are there, in the order they were created. Two dishes with the same name can only
 * meet for a moment, until the server merges them; meanwhile the older one is shown.
 */
export function dishesFrom(store: FieldStore): DishPrimitives[] {
  const byKey = new Map<string, StoredDish>();

  for (const stored of storedDishes(store)) {
    const other = byKey.get(stored.key);

    if (!other || isOlder(stored, other)) {
      byKey.set(stored.key, stored);
    }
  }

  return [...byKey.values()].sort((a, b) => (isOlder(a, b) ? -1 : 1)).map(({ dish }) => dish);
}

/** Every live dish, clashing names included, for the server to merge them. */
export function storedDishes(store: FieldStore): StoredDish[] {
  const dishes: StoredDish[] = [];

  for (const record of store.recordsOf('dish')) {
    const fields = store.fieldsOf(record);
    const name = fields.get('name');

    if (fields.has('deleted') || typeof name?.value !== 'string') {
      continue;
    }

    const bannedAt = fields.get('bannedAt')?.value;
    const group = fields.get('group')?.value;
    const dish: DishPrimitives = {
      id: idOf(record),
      name: name.value,
      ingredients: strings(fields.get('ingredients')?.value),
      ...(typeof bannedAt === 'string' && { bannedAt }),
      ...(typeof group === 'string' && { group }),
    };

    dishes.push({
      dish,
      key: DishName.fromString(dish.name).key,
      created: fields.get('created')?.hlc ?? name.hlc,
    });
  }

  return dishes;
}

export function isOlder(a: StoredDish, b: StoredDish): boolean {
  return a.created < b.created || (a.created === b.created && a.dish.id < b.dish.id);
}

export function datesIn(store: FieldStore): string[] {
  return store.recordsOf('day').map(idOf).sort();
}

export function dayFrom(store: FieldStore, date: string): DayPrimitives {
  // In the order they were set; fields set by the same save, by name, so every device agrees.
  const fields = [...store.fieldsOf(recordOf('day', date))].sort(
    ([fieldA, a], [fieldB, b]) => compare(a.hlc, b.hlc) || compare(fieldA, fieldB),
  );
  const day: DayPrimitives = { date, skipped: [], missingIngredients: [] };

  for (const [field, { value }] of fields) {
    if (field.startsWith(SKIPPED)) {
      day.skipped.push(field.slice(SKIPPED.length));
    } else if (field.startsWith(MISSING) && typeof value === 'string') {
      day.missingIngredients.push(value);
    } else if (field === 'craving' && typeof value === 'string') {
      day.craving = value;
    } else if (field === 'cravingGroup' && typeof value === 'string') {
      day.cravingGroup = value;
    } else if (field === 'meal' && isMeal(value)) {
      day.meal = { dishId: value.dishId, dishName: value.dishName };
    }
  }

  return day;
}

/** The items of the shopping list, in the order they were added; those added at once, by name. */
export function shoppingItemsFrom(store: FieldStore): ShoppingListPrimitives['items'] {
  return store
    .recordsOf('shopping')
    .map(record => ({ record, fields: store.fieldsOf(record) }))
    .filter(({ fields }) => typeof fields.get('listed')?.value === 'string')
    .sort(
      (a, b) =>
        compare(a.fields.get('listed')?.hlc ?? '', b.fields.get('listed')?.hlc ?? '') ||
        compare(a.record, b.record),
    )
    .map(({ fields }) => ({
      ingredient: fields.get('listed')?.value as string,
      bought: fields.get('bought')?.value === true,
    }));
}

function strings(value: FieldValue | undefined): string[] {
  return Array.isArray(value) ? value.filter(each => typeof each === 'string') : [];
}

function isMeal(value: FieldValue): value is { dishId: string; dishName: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    typeof value.dishId === 'string' &&
    typeof value.dishName === 'string'
  );
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
