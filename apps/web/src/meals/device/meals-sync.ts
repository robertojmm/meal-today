import type { PulledChanges, PushedChanges } from '@meal-today/meals-application';
import { Day, type DayPrimitives, Dish, ShoppingList } from '@meal-today/meals-domain';
import {
  datesIn,
  dayFrom,
  dishesFrom,
  type FieldChange,
  FieldStore,
  shoppingItemsFrom,
} from '@meal-today/meals-sync';

import type { MealsDatabase } from './meals-database';
import { CLOCK, RECIPE_BOOK_ID, SHOPPING_LIST_ID } from './meals-store';

/** Where the changes go and come from: the API, or a server in memory in the tests. */
export interface SyncServer {
  push(changes: FieldChange[]): Promise<PushedChanges>;
  pull(since: number): Promise<PulledChanges>;
}

const CURSOR = 'cursor';
/** The family the fields on the device belong to. */
const FAMILY = 'family';
export const PUSH_SIZE = 500;
/** Enough for months offline; whatever is left goes on the next sync. */
const MAX_PUSHES = 20;

/**
 * Brings the device and the account together: pushes the outbox, then pulls what changed since the
 * last pull, the merges of the server included. A pulled field wins only if its HLC is later than
 * the one on the device, and then the change waiting in the outbox for it is dropped.
 */
export class MealsSync {
  constructor(
    private readonly database: MealsDatabase,
    private readonly server: SyncServer,
  ) {}

  /** Tells whether anything on the device changed, so that the screens can show it. */
  async run(): Promise<boolean> {
    const rejected = await this.push();
    const pulled = await this.pull(rejected);

    return rejected || pulled;
  }

  /** Tells whether the server turned any change down, and its value must be pulled again. */
  private async push(): Promise<boolean> {
    let rejected = false;

    for (let pushes = 0; pushes < MAX_PUSHES; pushes++) {
      const sent = await this.database.outbox.limit(PUSH_SIZE).toArray();

      if (sent.length === 0) {
        break;
      }
      const { results } = await this.server.push(sent);
      let waiting = false;

      await this.database.transaction('rw', this.database.everything, async () => {
        for (const [index, change] of sent.entries()) {
          const result = results[index];

          if (result?.status === 'rejected' && result.reason === 'clock-ahead') {
            waiting = true; // the server's clock will catch up with this one
            continue;
          }
          const key: [string, string] = [change.record, change.field];
          const current = await this.database.outbox.get(key);

          if (current?.hlc === change.hlc) {
            await this.database.outbox.delete(key);
          }
          if (result?.status === 'rejected') {
            // Forgotten here, so that whatever the server has takes its place.
            rejected = true;
            if ((await this.database.fields.get(key))?.hlc === change.hlc) {
              await this.database.fields.delete(key);
            }
          }
        }
      });

      if (waiting || sent.length < PUSH_SIZE) {
        break;
      }
    }

    return rejected;
  }

  private async pull(again: boolean): Promise<boolean> {
    let fromTheStart = again;
    let since = fromTheStart ? 0 : Number((await this.database.settings.get(CURSOR))?.value ?? 0);
    let changed = false;

    for (let hasMore = true; hasMore; ) {
      const page = await this.server.pull(since);

      if (await this.isAnotherFamily(page.familyId)) {
        await this.forgetFamily();
        fromTheStart = true;
        if (since > 0) {
          since = 0;
          continue;
        }
      }

      await this.database.transaction('rw', this.database.everything, async () => {
        await this.database.settings.put({ key: FAMILY, value: page.familyId });
        const adopted = await this.adopt(page);
        const applied = await this.apply(page.changes);

        // Each page on its own, so that a pull cut short leaves the screens as the fields are.
        if (adopted || applied || (fromTheStart && !changed)) {
          await this.rebuild();
          changed = true;
        }
        await this.database.settings.put({ key: CURSOR, value: String(page.cursor) });
      });
      ({ cursor: since, hasMore } = page);
    }

    return changed;
  }

  /** Whether the person joined or left a family since the last pull. The first one adopts it. */
  private async isAnotherFamily(familyId: string): Promise<boolean> {
    const known = (await this.database.settings.get(FAMILY))?.value;

    return known !== undefined && known !== familyId;
  }

  /**
   * Leaves only what is still to be pushed, which goes to the new family, so that everything else is
   * pulled again from the start.
   */
  private async forgetFamily(): Promise<void> {
    await this.database.transaction('rw', this.database.everything, async () => {
      const waiting = await this.database.outbox.toArray();

      await this.database.fields.clear();
      await this.database.fields.bulkPut(waiting);
      await this.database.days.clear();
      await this.database.settings.delete(CURSOR);
    });
  }

  /** The device takes the ids of the account, so a shared recipe book later needs no new ids. */
  private async adopt({ recipeBookId, shoppingListId }: PulledChanges): Promise<boolean> {
    const settings = this.database.settings;
    const [book, list] = await Promise.all([
      settings.get(RECIPE_BOOK_ID),
      settings.get(SHOPPING_LIST_ID),
    ]);

    await settings.put({ key: RECIPE_BOOK_ID, value: recipeBookId });
    await settings.put({ key: SHOPPING_LIST_ID, value: shoppingListId });

    return book?.value !== recipeBookId || list?.value !== shoppingListId;
  }

  private async apply(changes: FieldChange[]): Promise<boolean> {
    let changed = false;
    let latest = (await this.database.settings.get(CLOCK))?.value ?? '';

    for (const change of changes) {
      const key: [string, string] = [change.record, change.field];
      const current = await this.database.fields.get(key);

      latest = change.hlc > latest ? change.hlc : latest;
      if (current && current.hlc >= change.hlc) {
        continue;
      }
      await this.database.fields.put(change);
      if (((await this.database.outbox.get(key))?.hlc ?? '') < change.hlc) {
        await this.database.outbox.delete(key);
      }
      changed = true;
    }
    if (latest) {
      await this.database.settings.put({ key: CLOCK, value: latest });
    }

    return changed;
  }

  /**
   * Puts back the aggregates the screens read, from the fields. Anything the domain would not take,
   * which only a merge of two devices could bring, keeps what the device had.
   */
  private async rebuild(): Promise<void> {
    const store = FieldStore.of(await this.database.fields.toArray());
    const shoppingListId = (await this.database.settings.get(SHOPPING_LIST_ID))?.value ?? '';

    const dishes = dishesFrom(store).filter(isValid(Dish.fromPrimitives));
    await this.database.dishes.clear();
    await this.database.dishes.bulkPut(dishes);

    const days = datesIn(store).map(date => dayFrom(store, date));
    const old = new Map((await this.database.days.toArray()).map(day => [day.date, day]));
    await this.database.days.bulkPut(
      days
        .map(day => (isValid(Day.fromPrimitives)(day) ? day : old.get(day.date)))
        .filter((day): day is DayPrimitives => day !== undefined),
    );

    const list = { id: shoppingListId, items: shoppingItemsFrom(store) };
    if (isValid(ShoppingList.fromPrimitives)(list)) {
      await this.database.shoppingLists.clear();
      await this.database.shoppingLists.put(list);
    }
  }
}

function isValid<Primitives>(rebuild: (primitives: Primitives) => unknown) {
  return (primitives: Primitives): boolean => {
    try {
      rebuild(primitives);

      return true;
    } catch {
      return false;
    }
  };
}
