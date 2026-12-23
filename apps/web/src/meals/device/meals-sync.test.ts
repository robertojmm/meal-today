import 'fake-indexeddb/auto';

import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import Dexie from 'dexie';

import { Clock } from '@meal-today/domain-driven-design-application';
import {
  JoinFamilyUseCase,
  LeaveFamilyUseCase,
  PullChangesQuery,
  PushChangesUseCase,
  ShareFamilyLinkUseCase,
} from '@meal-today/meals-application';
import {
  ImmediateUnitOfWork,
  InMemoryFamilies,
  InMemoryFields,
} from '@meal-today/meals-application/testing';
import { Dish, DishGroup, Ingredient, MealDay } from '@meal-today/meals-domain';
import type { FieldChange } from '@meal-today/meals-sync';

import { MealsDatabase } from './meals-database';
import { MealsStore } from './meals-store';
import { MealsSync, type SyncServer } from './meals-sync';

const TODAY = MealDay.fromString('2026-12-23');
let time = 1_800_000_000_000;
let databases = 0;

class TestClock extends Clock {
  now(): Date {
    return new Date(time);
  }
}

/** The use cases of the server, with its fields in memory, and pulls in small pages. */
class Backend {
  readonly fields = new InMemoryFields();
  readonly families = new InMemoryFamilies(this.fields);
  private readonly uow = new ImmediateUnitOfWork();
  readonly push = new PushChangesUseCase(this.fields, this.families, this.uow, new TestClock());
  readonly pull = new PullChangesQuery(this.fields, this.families, 4);
  readonly share = new ShareFamilyLinkUseCase(this.families, this.uow, new TestClock());
  readonly join = new JoinFamilyUseCase(this.families, this.fields, this.uow, new TestClock());
  readonly leave = new LeaveFamilyUseCase(this.families, this.fields, this.uow);
}

/** The server as one person's devices reach it. */
class MemoryServer implements SyncServer {
  constructor(
    readonly backend = new Backend(),
    readonly userId = 'user',
  ) {}

  get fields() {
    return this.backend.fields;
  }

  push(changes: FieldChange[]) {
    return this.backend.push.execute({ userId: this.userId, changes: structuredClone(changes) });
  }

  async pull(since: number) {
    return structuredClone(await this.backend.pull.execute({ userId: this.userId, since }));
  }
}

function device(server: SyncServer, name = `sync-test-${++databases}`) {
  const database = new MealsDatabase(name);
  const store = new MealsStore(database, () => time);
  const sync = new MealsSync(database, server);

  return { database, store, sync: () => sync.run() };
}

type Device = ReturnType<typeof device>;

/** Each action a little later than the one before, as a person would do them. */
const later = () => {
  time += 1000;
};

async function addDish({ store }: Device, name: string, ingredients: string[]) {
  later();
  const dish = Dish.create(name, ingredients);

  await store.changeRecipeBook(dish.id, book => book.withDish(dish));

  return dish;
}

async function changeToday(
  { store }: Device,
  change: (day: Awaited<ReturnType<MealsStore['day']>>) => typeof day,
) {
  later();
  await store.saveDay(change(await store.day(TODAY)));
}

const dishesOf = async ({ store }: Device) =>
  (await store.recipeBook()).dishes.map(dish => ({
    name: dish.name.value,
    ingredients: dish.ingredients.map(ingredient => ingredient.name),
  }));

describe('MealsSync', () => {
  let server: MemoryServer;
  let phone: Device;
  let laptop: Device;

  beforeEach(async () => {
    server = new MemoryServer();
    phone = device(server);
    laptop = device(server);
    await phone.store.start();
    await laptop.store.start();
  });

  test('a dish added on one device reaches the other, which takes the ids of the account', async () => {
    await addDish(phone, 'Tortilla', ['huevos', 'patatas']);

    await phone.sync();
    assert.equal(await laptop.sync(), true);

    assert.deepEqual(await dishesOf(laptop), [
      { name: 'Tortilla', ingredients: ['huevos', 'patatas'] },
    ]);
    assert.deepEqual(
      (await laptop.store.recipeBook()).id.toPrimitives(),
      (await phone.store.recipeBook()).id.toPrimitives(),
    );
    assert.equal(await phone.database.outbox.count(), 0);
    assert.equal(await laptop.sync(), false);
  });

  test('dishes with the same name, made offline on both devices, become one', async () => {
    const tortilla = await addDish(phone, 'Tortilla', ['huevos']);
    const other = await addDish(laptop, 'tortilla', ['cebolla']);
    await changeToday(laptop, day => day.choosing(other));

    await phone.sync();
    await laptop.sync();
    await phone.sync();

    for (const each of [phone, laptop]) {
      assert.deepEqual(await dishesOf(each), [
        { name: 'Tortilla', ingredients: ['huevos', 'cebolla'] },
      ]);
      assert.equal(
        (await each.store.day(TODAY)).meal?.dishId.toPrimitives(),
        tortilla.id.toPrimitives(),
      );
    }
  });

  test('skips on both devices add up, and the later craving wins', async () => {
    const tortilla = await addDish(phone, 'Tortilla', ['huevos']);
    const salad = await addDish(phone, 'Ensalada', ['lechuga']);
    await phone.sync();
    await laptop.sync();

    await changeToday(phone, day =>
      day.skipping(tortilla.id).cravingFor(Ingredient.fromName('queso')),
    );
    await changeToday(laptop, day =>
      day.skipping(salad.id).cravingFor(Ingredient.fromName('arroz')),
    );
    await phone.sync();
    await laptop.sync();
    await phone.sync();

    for (const each of [phone, laptop]) {
      const day = await each.store.day(TODAY);

      assert.deepEqual(
        day.skipped.map(id => id.toPrimitives()).sort(),
        [tortilla.id.toPrimitives(), salad.id.toPrimitives()].sort(),
      );
      assert.equal(day.craving?.name, 'arroz');
    }
  });

  test('a deleted dish brought back by undo comes back everywhere', async () => {
    const tortilla = await addDish(phone, 'Tortilla', ['huevos']);
    await phone.sync();
    await laptop.sync();

    later();
    await phone.store.changeRecipeBook(tortilla.id, book => book.withoutDish(tortilla.id));
    await phone.sync();
    await laptop.sync();
    assert.deepEqual(await dishesOf(laptop), []);

    later();
    await phone.store.changeRecipeBook(tortilla.id, book => book.withDish(tortilla));
    await phone.sync();
    await laptop.sync();
    assert.deepEqual(await dishesOf(laptop), [{ name: 'Tortilla', ingredients: ['huevos'] }]);
  });

  test('the kind of a dish, and a craving for a kind, reach the other device', async () => {
    later();
    await phone.store.addDishes([{ name: 'Merluza', ingredients: ['merluza'], group: 'fish' }]);
    await changeToday(phone, day => day.cravingForGroup(DishGroup.fromString('fish')));
    await phone.sync();
    await laptop.sync();

    assert.equal((await laptop.store.recipeBook()).dishes[0]?.group?.key, 'fish');
    assert.equal((await laptop.store.day(TODAY)).cravingGroup?.key, 'fish');
  });

  test('the outbox keeps only the latest change of each field', async () => {
    for (const craving of ['queso', 'arroz', 'pasta']) {
      await changeToday(phone, day => day.cravingFor(Ingredient.fromName(craving)));
    }

    const outbox = await phone.database.outbox.toArray();

    assert.deepEqual(
      outbox.filter(change => change.field === 'craving').map(change => change.value),
      ['pasta'],
    );
  });

  test('the shopping list follows the account', async () => {
    later();
    await phone.store.saveShoppingList(
      (await phone.store.shoppingList()).adding(Ingredient.fromName('tomates')),
    );
    await phone.sync();
    await laptop.sync();

    later();
    await laptop.store.saveShoppingList(
      (await laptop.store.shoppingList()).ticking(Ingredient.fromName('tomates')),
    );
    await laptop.sync();
    await phone.sync();

    for (const each of [phone, laptop]) {
      const list = await each.store.shoppingList();

      assert.deepEqual(list.toPrimitives().items, [{ ingredient: 'tomates', bought: true }]);
      assert.equal(
        list.id.toPrimitives(),
        server.fields.accounts.get(await server.backend.families.familyOf('user'))?.shoppingListId,
      );
    }
  });

  test('a device used before there was sync uploads what it had', async () => {
    const name = `sync-test-${++databases}`;
    const old = new Dexie(name);
    old.version(1).stores({ dishes: 'id', days: 'date', shoppingLists: 'id', settings: 'key' });
    const pisto = Dish.create('Pisto', ['calabacín']).toPrimitives();
    await old.table('dishes').put(pisto);
    await old
      .table('days')
      .put({ date: TODAY.toPrimitives(), skipped: [pisto.id], missingIngredients: [] });
    await old.table('settings').put({ key: 'started', value: 'long ago' });
    old.close();

    const upgraded = device(server, name);
    await upgraded.store.start();
    await upgraded.sync();
    await laptop.sync();

    assert.deepEqual(await dishesOf(laptop), [{ name: 'Pisto', ingredients: ['calabacín'] }]);
    assert.deepEqual(
      (await laptop.store.day(TODAY)).skipped.map(id => id.toPrimitives()),
      [pisto.id],
    );
  });

  test('joining a family brings its recipes to every device, and leaving takes a copy', async () => {
    const other = new MemoryServer(server.backend, 'ana');
    const anasPhone = device(other);
    await anasPhone.store.start();
    await addDish(anasPhone, 'Paella', ['arroz']);
    await anasPhone.sync();
    await addDish(phone, 'Pisto', ['calabacín']);
    await phone.sync();
    await laptop.sync();

    const { token } = await server.backend.share.execute({ userId: 'ana' });
    await server.backend.join.execute({ userId: 'user', token });
    // Something done on the laptop meanwhile still gets there.
    await addDish(laptop, 'Gazpacho', ['tomates']);

    await laptop.sync();
    await phone.sync();
    await anasPhone.sync();

    for (const each of [phone, laptop, anasPhone]) {
      assert.deepEqual((await dishesOf(each)).map(({ name }) => name).sort(), [
        'Gazpacho',
        'Paella',
        'Pisto',
      ]);
    }
    assert.equal(
      (await phone.store.recipeBook()).id.toPrimitives(),
      (await anasPhone.store.recipeBook()).id.toPrimitives(),
    );

    await server.backend.leave.execute({ userId: 'user', keepCopy: false });
    await phone.sync();

    assert.deepEqual(await dishesOf(phone), []);
    assert.notEqual(
      (await phone.store.recipeBook()).id.toPrimitives(),
      (await anasPhone.store.recipeBook()).id.toPrimitives(),
    );
  });
});
