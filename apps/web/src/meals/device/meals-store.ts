import {
  Day,
  Dish,
  type DishId,
  MealDay,
  MealHistory,
  RecipeBook,
  RecipeBookId,
  ShoppingList,
  ShoppingListId,
} from '@meal-today/meals-domain';

import type { MealsDatabase } from './meals-database';

const RECIPE_BOOK_ID = 'recipe-book-id';
const SHOPPING_LIST_ID = 'shopping-list-id';
const STARTED = 'started';

/**
 * Loads and saves the aggregates kept on the device. A change to the recipe book is checked against
 * the whole book, and only the dish that changed is written.
 */
export class MealsStore {
  constructor(private readonly database: MealsDatabase) {}

  /** Fills an empty recipe book on the very first launch, never again. */
  async start(starterPack: readonly { name: string; ingredients: readonly string[] }[]) {
    await this.database.transaction(
      'rw',
      this.database.settings,
      this.database.dishes,
      async () => {
        if (await this.database.settings.get(STARTED)) {
          return;
        }
        let book = await this.recipeBook();

        if (book.dishes.length === 0) {
          for (const { name, ingredients } of starterPack) {
            book = book.withDish(Dish.create(name, ingredients));
          }
          await this.database.dishes.bulkPut(book.dishes.map(dish => dish.toPrimitives()));
        }
        await this.database.settings.put({ key: STARTED, value: new Date().toISOString() });
      },
    );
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
    return this.database.transaction(
      'rw',
      this.database.dishes,
      this.database.settings,
      async () => {
        const book = change(await this.recipeBook());
        const dish = book.find(id);

        if (dish) {
          await this.database.dishes.put(dish.toPrimitives());
        } else {
          await this.database.dishes.delete(id.toPrimitives());
        }

        return book;
      },
    );
  }

  async day(date: MealDay): Promise<Day> {
    const saved = await this.database.days.get(date.toPrimitives());

    return saved ? Day.fromPrimitives(saved) : new Day(date);
  }

  async saveDay(day: Day): Promise<void> {
    await this.database.days.put(day.toPrimitives());
  }

  async history(): Promise<MealHistory> {
    const days = await this.database.days.toArray();

    return new MealHistory(days.map(Day.fromPrimitives));
  }

  async shoppingList(): Promise<ShoppingList> {
    const id = await this.idOf(SHOPPING_LIST_ID, () => ShoppingListId.generate().toPrimitives());
    const saved = await this.database.shoppingLists.get(id);

    return saved
      ? ShoppingList.fromPrimitives(saved)
      : new ShoppingList(ShoppingListId.fromString(id));
  }

  async saveShoppingList(list: ShoppingList): Promise<void> {
    await this.database.shoppingLists.put(list.toPrimitives());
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
