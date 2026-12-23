import { DomainException } from '@meal-today/domain-driven-design-domain';
import {
  Day,
  Dish,
  DishId,
  DishName,
  Ingredient,
  isDishGroupKey,
  MAX_INGREDIENTS,
  ShoppingList,
} from '@meal-today/meals-domain';
import {
  dayFrom,
  type FieldChange,
  FieldStore,
  type FieldValue,
  idOf,
  shoppingItemsFrom,
  storedDishes,
} from '@meal-today/meals-sync';

type Rule = (value: FieldValue, field: string) => boolean;

const isNothing = (value: FieldValue) => value === null;
const isTrue: Rule = value => value === true || isNothing(value);
const isText: Rule = value => typeof value === 'string' || isNothing(value);
const isDate: Rule = value =>
  isNothing(value) || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));
// A name and a list of ingredients are checked on their own too: the rest of the dish may come later.
const isName: Rule = value => typeof value === 'string' && Boolean(DishName.fromString(value));
const isIngredients: Rule = value =>
  Array.isArray(value) &&
  value.length <= MAX_INGREDIENTS &&
  value.every(each => typeof each === 'string' && Boolean(Ingredient.fromName(each)));
const isGroup: Rule = value =>
  isNothing(value) || (typeof value === 'string' && isDishGroupKey(value));
const isMeal: Rule = value =>
  isNothing(value) ||
  (typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === 2 &&
    typeof value.dishId === 'string' &&
    typeof value.dishName === 'string' &&
    value.dishName.length > 0);
/** An ingredient kept under its key: the name must have that key. */
const isIngredientAt =
  (prefix: string): Rule =>
  (value, field) =>
    isNothing(value) ||
    (typeof value === 'string' && Ingredient.fromName(value).key === field.slice(prefix.length));

// What a device may write. `mergedInto` is not here: only the server merges dishes.
const DISH_FIELDS: Record<string, Rule> = {
  created: isTrue,
  name: isName,
  ingredients: isIngredients,
  bannedAt: isDate,
  group: isGroup,
  deleted: isTrue,
};

function ruleOf(record: string, field: string): Rule | undefined {
  if (record.startsWith('dish/')) {
    return DISH_FIELDS[field];
  }
  if (record.startsWith('day/')) {
    if (field === 'meal') return isMeal;
    if (field === 'craving') return isText;
    if (field === 'cravingGroup') return isGroup;
    if (field.startsWith('skipped/')) return isTrue;
    if (field.startsWith('missing/')) return isIngredientAt('missing/');
    return undefined;
  }
  if (record.startsWith('shopping/')) {
    if (field === 'listed') return value => isIngredientAt('')(value, idOf(record));
    if (field === 'bought') return isTrue;
  }

  return undefined;
}

/**
 * Whether a change from a device may be kept: a field it may write, a value of the right kind, and
 * the record it changes still valid for the domain once changed. Names clashing with other dishes are
 * fine: the server merges them afterwards.
 */
export function isValidChange(
  store: FieldStore,
  change: FieldChange,
  shoppingListId: string,
): boolean {
  const { record, field, value } = change;

  try {
    const rule = ruleOf(record, field);

    if (!rule?.(value, field)) {
      return false;
    }

    const trial = FieldStore.of(store.changes().filter(each => each.record === record));
    trial.apply(change);

    if (record.startsWith('dish/')) {
      DishId.fromString(idOf(record));
      for (const { dish } of storedDishes(trial)) {
        Dish.fromPrimitives(dish);
      }
    } else if (record.startsWith('day/')) {
      const day = dayFrom(trial, idOf(record));

      for (const id of day.skipped) {
        DishId.fromString(id);
      }
      if (day.meal) {
        DishId.fromString(day.meal.dishId);
      }
      Day.fromPrimitives(day);
    } else {
      ShoppingList.fromPrimitives({ id: shoppingListId, items: shoppingItemsFrom(trial) });
    }

    return true;
  } catch (error) {
    if (error instanceof DomainException) {
      return false;
    }

    throw error;
  }
}
