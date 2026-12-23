import { Uuid } from '@meal-today/domain-driven-design-domain';
import {
  Day,
  Dish,
  DishGroup,
  type DishId,
  type DishPrimitives,
  type MealDay,
  MealHistory,
  RecipeBook,
  RecipeBookId,
  ShoppingList,
  ShoppingListId,
} from '@meal-today/meals-domain';
import {
  changesBetween,
  Hlc,
  HybridClock,
  type Snapshot,
  snapshotOfDay,
  snapshotOfDishes,
  snapshotOfShoppingList,
} from '@meal-today/meals-sync';

import type { MealsDatabase } from './meals-database';

export const RECIPE_BOOK_ID = 'recipe-book-id';
export const SHOPPING_LIST_ID = 'shopping-list-id';
export const DEVICE_ID = 'device-id';
/** The latest HLC this device made or received, so that the next one comes after it. */
export const CLOCK = 'clock';
const STARTED = 'started';
/** Set once the aggregates saved before syncing existed have been turned into fields. */
const FIELDS_READY = 'fields-ready';
const GROUPS_FILLED = 'groups-filled';

/**
 * Loads and saves the aggregates kept on the device. A change to the recipe book is checked against
 * the whole book, and only the dish that changed is written. Every save also writes down, as fields
 * stamped with the clock of the device, what it changed, for the sync to push.
 */
export class MealsStore {
  constructor(
    private readonly database: MealsDatabase,
    private readonly now: () => number = Date.now,
  ) {}

  /** Gets the device ready, turning what was saved before there was sync into fields. */
  async start(): Promise<void> {
    await this.write(async () => {
      if (!(await this.database.settings.get(FIELDS_READY))) {
        await this.record(new Map(), await this.snapshotOfEverything());
        await this.database.settings.put({ key: FIELDS_READY, value: new Date().toISOString() });
      }
    });
  }

  /** Whether the first launch is over: dishes were picked or skipped, or there were some already. */
  async isWelcomed(): Promise<boolean> {
    return (
      (await this.database.settings.get(STARTED)) !== undefined ||
      (await this.database.dishes.count()) > 0
    );
  }

  async welcome(): Promise<void> {
    await this.database.settings.put({ key: STARTED, value: new Date().toISOString() });
  }

  /** Adds the dishes picked from the catalogue, but those whose name the recipe book already has. */
  async addDishes(
    picked: readonly { name: string; ingredients: readonly string[]; group?: string }[],
  ) {
    return this.write(async () => {
      let book = await this.recipeBook();
      const added: DishPrimitives[] = [];

      for (const { name, ingredients, group } of picked) {
        const dish = Dish.create(name, ingredients, group);

        if (!book.dishes.some(each => each.name.isSameAs(dish.name))) {
          book = book.withDish(dish);
          added.push(dish.toPrimitives());
        }
      }
      await this.database.dishes.bulkPut(added);
      await this.record(new Map(), snapshotOfDishes(added));
      await this.welcome();

      return added.length;
    });
  }

  /**
   * Gives a kind to the dishes saved before there were kinds, when the catalogue has one for their
   * name: the starter pack of the first versions came from it. Once per device.
   */
  async fillGroups(groupOf: (nameKey: string) => string | undefined): Promise<void> {
    await this.write(async () => {
      if (await this.database.settings.get(GROUPS_FILLED)) {
        return;
      }
      for (const before of await this.database.dishes.toArray()) {
        const dish = Dish.fromPrimitives(before);
        const group = dish.group ? undefined : groupOf(dish.name.key);

        if (group) {
          const after = dish.inGroup(DishGroup.fromString(group)).toPrimitives();

          await this.database.dishes.put(after);
          await this.record(snapshotOfDishes([before]), snapshotOfDishes([after]));
        }
      }
      await this.database.settings.put({ key: GROUPS_FILLED, value: new Date().toISOString() });
    });
  }

  /** Empties the device, for whoever uses it next: everything, the outbox and the cursor too. */
  async forget(): Promise<void> {
    await this.write(async () => {
      await Promise.all(this.database.everything.map(table => table.clear()));
    });
  }

  async recipeBook(): Promise<RecipeBook> {
    const [id, dishes] = await Promise.all([
      this.idOf(RECIPE_BOOK_ID, () => RecipeBookId.generate().toPrimitives()),
      this.database.dishes.toArray(),
    ]);

    return new RecipeBook(RecipeBookId.fromString(id), dishes.map(Dish.fromPrimitives));
  }

  /** Changes the recipe book and keeps the dish that changed, or forgets it if it is gone. */
  async changeRecipeBook(
    id: DishId,
    change: (book: RecipeBook) => RecipeBook,
  ): Promise<RecipeBook> {
    return this.write(async () => {
      const before = await this.database.dishes.get(id.toPrimitives());
      const book = change(await this.recipeBook());
      const dish = book.find(id)?.toPrimitives();

      if (dish) {
        await this.database.dishes.put(dish);
      } else {
        await this.database.dishes.delete(id.toPrimitives());
      }
      await this.record(
        snapshotOfDishes(before ? [before] : []),
        snapshotOfDishes(dish ? [dish] : []),
      );

      return book;
    });
  }

  async day(date: MealDay): Promise<Day> {
    const saved = await this.database.days.get(date.toPrimitives());

    return saved ? Day.fromPrimitives(saved) : new Day(date);
  }

  async saveDay(day: Day): Promise<void> {
    await this.write(async () => {
      const after = day.toPrimitives();
      const before = await this.database.days.get(after.date);

      await this.database.days.put(after);
      await this.record(before ? snapshotOfDay(before) : new Map(), snapshotOfDay(after));
    });
  }

  async history(): Promise<MealHistory> {
    const days = await this.database.days.toArray();

    return new MealHistory(days.map(Day.fromPrimitives));
  }

  async shoppingList(): Promise<ShoppingList> {
    const id = await this.shoppingListId();
    const saved = await this.database.shoppingLists.get(id);

    return saved
      ? ShoppingList.fromPrimitives(saved)
      : new ShoppingList(ShoppingListId.fromString(id));
  }

  /** Kept under the id of the list of this device, which may have changed to the account's. */
  async saveShoppingList(list: ShoppingList): Promise<void> {
    await this.write(async () => {
      const before = await this.shoppingList();
      const after = { ...list.toPrimitives(), id: before.id.toPrimitives() };

      await this.database.shoppingLists.put(after);
      await this.record(
        snapshotOfShoppingList(before.toPrimitives()),
        snapshotOfShoppingList(after),
      );
    });
  }

  /** Writes down what a save changed, as fields, for this device and for the sync to push. */
  private async record(before: Snapshot, after: Snapshot): Promise<void> {
    const changes = changesBetween(before, after, '');

    if (changes.length === 0) {
      return;
    }
    const hlc = await this.stamp();
    const stamped = changes.map(change => ({ ...change, hlc }));

    await this.database.fields.bulkPut(stamped);
    await this.database.outbox.bulkPut(stamped);
  }

  private async stamp(): Promise<string> {
    const deviceId = await this.idOf(DEVICE_ID, () => Uuid.generate().toPrimitives());
    const latest = await this.database.settings.get(CLOCK);
    const clock = new HybridClock(
      Uuid.fromString(deviceId),
      this.now,
      latest && Hlc.fromString(latest.value),
    );
    const hlc = clock.tick().toPrimitives();

    await this.database.settings.put({ key: CLOCK, value: hlc });

    return hlc;
  }

  private async snapshotOfEverything(): Promise<Snapshot> {
    const [dishes, days, list] = await Promise.all([
      this.database.dishes.toArray(),
      this.database.days.toArray(),
      this.database.shoppingLists.get(await this.shoppingListId()),
    ]);

    return new Map([
      ...snapshotOfDishes(dishes),
      ...days.flatMap(day => [...snapshotOfDay(day)]),
      ...(list ? snapshotOfShoppingList(list) : []),
    ]);
  }

  private shoppingListId(): Promise<string> {
    return this.idOf(SHOPPING_LIST_ID, () => ShoppingListId.generate().toPrimitives());
  }

  private write<Result>(work: () => Promise<Result>): Promise<Result> {
    return this.database.transaction('rw', this.database.everything, work);
  }

  private async idOf(key: string, generate: () => string): Promise<string> {
    const saved = await this.database.settings.get(key);

    if (saved) {
      return saved.value;
    }
    const value = generate();

    await this.database.settings.put({ key, value });

    return value;
  }
}
