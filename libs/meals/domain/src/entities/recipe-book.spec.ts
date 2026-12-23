import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { DishNotFoundException } from '../exceptions/dish-not-found.exception';
import { DuplicateDishNameException } from '../exceptions/duplicate-dish-name.exception';
import { DishId } from '../value-objects/dish-id.value-object';
import { DishName } from '../value-objects/dish-name.value-object';
import { RecipeBookId } from '../value-objects/recipe-book-id.value-object';
import { Dish } from './dish.entity';
import { RecipeBook } from './recipe-book';

const recipeBook = (dishes: Dish[] = []) => new RecipeBook(RecipeBookId.generate(), dishes);

describe('RecipeBook', () => {
  test('adds, replaces and removes dishes', () => {
    const lentils = Dish.create('Lentejas', ['lentejas']);
    const book = recipeBook().withDish(lentils);
    const renamed = book.withDish(lentils.renamed(DishName.fromString('Lentejas estofadas')));

    assert.equal(book.dishes.length, 1);
    assert.equal(renamed.dishes.length, 1);
    assert.equal(renamed.get(lentils.id).name.value, 'Lentejas estofadas');
    assert.equal(renamed.withoutDish(lentils.id).dishes.length, 0);
  });

  test('stays the same recipe book as its dishes change', () => {
    const empty = recipeBook();
    const changed = empty.withDish(Dish.create('Croquetas')).withoutDish(DishId.generate());

    assert.ok(changed.isEqualTo(empty));
  });

  test('does not let two dishes have the same name', () => {
    const book = recipeBook().withDish(Dish.create('Pollo al curry'));

    assert.throws(() => book.withDish(Dish.create('POLLO AL CURRY')), DuplicateDishNameException);
    assert.throws(
      () => recipeBook([Dish.create('Sopa'), Dish.create('sopas')]),
      DuplicateDishNameException,
    );
  });

  test('lets a dish keep its own name when it changes', () => {
    const soup = Dish.create('Sopa', ['fideos']);
    const book = recipeBook([soup]);

    assert.ok(book.withDish(soup.renamed(DishName.fromString('SOPA'))));
  });

  test('shows each ingredient as it was first typed', () => {
    const book = recipeBook()
      .withDish(Dish.create('Gazpacho', ['Tomate', 'Pepino']))
      .withDish(Dish.create('Ensalada', ['tomates', 'lechuga']));

    assert.deepEqual(
      book.ingredients.map(each => each.name),
      ['Tomate', 'Pepino', 'lechuga'],
    );
    assert.deepEqual(
      book.dishes[1]?.ingredients.map(each => each.name),
      ['Tomate', 'lechuga'],
    );
  });

  test('tells the available dishes from the banned ones', () => {
    const banned = Dish.create('Hígado').banned(new Date());
    const book = recipeBook([Dish.create('Macarrones'), banned]);

    assert.deepEqual(
      book.available.map(dish => dish.name.value),
      ['Macarrones'],
    );
    assert.deepEqual(
      book.banned.map(dish => dish.name.value),
      ['Hígado'],
    );
  });

  test('says when a dish is not there', () => {
    const id = DishId.generate();

    assert.equal(recipeBook().find(id), undefined);
    assert.throws(() => recipeBook().get(id), DishNotFoundException);
  });
});
