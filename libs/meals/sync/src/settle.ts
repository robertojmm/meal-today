import { Ingredient, MAX_INGREDIENTS } from '@meal-today/meals-domain';

import { isOlder, type StoredDish, storedDishes } from './aggregate-fields';
import { isBan } from './bans';
import { type FieldChange, type FieldStore, idOf, recordOf } from './field-store';

const SKIPPED = 'skipped/';
const MAX_ROUNDS = 8;

/**
 * Makes the changes the server decides by itself after a push, and applies them to the store:
 *
 * - Two live dishes with the same name merge into the older one. The other is deleted, pointing to it,
 *   its ingredients join the older one's, being banned wins for each person, and so does having a kind.
 * - Days that skipped or chose a merged dish point to the dish it was merged into.
 *
 * Each round is stamped apart, as a change may follow from the previous one. Settling a settled store
 * changes nothing.
 */
export function settle(store: FieldStore, stamp: () => string): FieldChange[] {
  const made: FieldChange[] = [];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const hlc = stamp();
    const changes = [...mergeClashes(store, hlc), ...redirectDays(store, hlc)];

    if (changes.length === 0) {
      break;
    }
    for (const change of changes) {
      store.apply(change);
    }
    made.push(...changes);
  }

  return made;
}

function mergeClashes(store: FieldStore, hlc: string): FieldChange[] {
  const groups = new Map<string, StoredDish[]>();

  for (const stored of storedDishes(store)) {
    groups.set(stored.key, [...(groups.get(stored.key) ?? []), stored]);
  }

  const changes: FieldChange[] = [];

  for (const group of groups.values()) {
    if (group.length < 2) {
      continue;
    }

    const [kept, ...merged] = [...group].sort((a, b) => (isOlder(a, b) ? -1 : 1));
    const record = recordOf('dish', kept.dish.id);
    const ingredients = joinIngredients([kept, ...merged].map(({ dish }) => dish.ingredients));

    if (JSON.stringify(ingredients) !== JSON.stringify(kept.dish.ingredients)) {
      changes.push({ record, field: 'ingredients', value: ingredients, hlc });
    }
    for (const [field, value] of earliestBans(store, [kept, ...merged])) {
      if (store.value(record, field) === null) {
        changes.push({ record, field, value, hlc });
      }
    }
    const kind = merged.find(({ dish }) => dish.group)?.dish.group;
    if (kind && !kept.dish.group) {
      changes.push({ record, field: 'group', value: kind, hlc });
    }
    for (const { dish } of merged) {
      const other = recordOf('dish', dish.id);

      changes.push(
        { record: other, field: 'deleted', value: true, hlc },
        { record: other, field: 'mergedInto', value: kept.dish.id, hlc },
      );
    }
  }

  return changes;
}

/** Each ban on any of the dishes, with its earliest date. */
function earliestBans(store: FieldStore, dishes: readonly StoredDish[]): Map<string, string> {
  const bans = new Map<string, string>();

  for (const { dish } of dishes) {
    for (const [field, { value }] of store.fieldsOf(recordOf('dish', dish.id))) {
      const current = bans.get(field);

      if (isBan(field) && typeof value === 'string' && (!current || value < current)) {
        bans.set(field, value);
      }
    }
  }

  return bans;
}

function joinIngredients(lists: readonly string[][]): string[] {
  const byKey = new Map<string, string>();

  for (const name of lists.flat()) {
    const { key } = Ingredient.fromName(name);

    if (!byKey.has(key)) {
      byKey.set(key, name);
    }
  }

  return [...byKey.values()].slice(0, MAX_INGREDIENTS);
}

function redirectDays(store: FieldStore, hlc: string): FieldChange[] {
  const targets = mergeTargets(store);

  if (targets.size === 0) {
    return [];
  }

  const changes: FieldChange[] = [];

  for (const record of store.recordsOf('day')) {
    const fields = store.fieldsOf(record);

    for (const [field] of fields) {
      const target = field.startsWith(SKIPPED) && targets.get(field.slice(SKIPPED.length));

      if (target) {
        changes.push({ record, field, value: null, hlc });
        if (!fields.has(SKIPPED + target)) {
          changes.push({ record, field: SKIPPED + target, value: true, hlc });
        }
      }
    }

    const meal = fields.get('meal')?.value;
    const target =
      meal && typeof meal === 'object' && !Array.isArray(meal) && typeof meal.dishId === 'string'
        ? targets.get(meal.dishId)
        : undefined;

    if (meal && typeof meal === 'object' && !Array.isArray(meal) && target) {
      changes.push({ record, field: 'meal', value: { ...meal, dishId: target }, hlc });
    }
  }

  return changes;
}

/** Each merged dish, and the live dish it ended up in, following merges of merges. */
function mergeTargets(store: FieldStore): Map<string, string> {
  const into = new Map<string, string>();

  for (const record of store.recordsOf('dish')) {
    const target = store.value(record, 'mergedInto');

    if (typeof target === 'string' && store.value(record, 'deleted') === true) {
      into.set(idOf(record), target);
    }
  }

  const targets = new Map<string, string>();

  for (const id of into.keys()) {
    let target = id;
    const seen = new Set<string>();

    while (into.has(target) && !seen.has(target)) {
      seen.add(target);
      target = into.get(target) as string;
    }
    if (target !== id) {
      targets.set(id, target);
    }
  }

  return targets;
}
