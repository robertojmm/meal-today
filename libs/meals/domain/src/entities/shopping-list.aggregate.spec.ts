import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { Ingredient } from '../value-objects/ingredient.value-object';
import { ShoppingListId } from '../value-objects/shopping-list-id.value-object';
import { ShoppingList } from './shopping-list.aggregate';

const empty = () => new ShoppingList(ShoppingListId.generate());
const eggs = Ingredient.fromName('Huevos');

describe('ShoppingList', () => {
  test('adds each ingredient once, matched like everywhere else', () => {
    const list = empty().adding(eggs).adding(Ingredient.fromName('huevo'));

    assert.equal(list.items.length, 1);
    assert.equal(list.items[0]?.ingredient.name, 'Huevos');
    assert.deepEqual(list.toBuy, [eggs]);
  });

  test('keeps a bought ingredient crossed out until the bought ones are cleared', () => {
    const list = empty().adding(eggs).ticking(eggs);

    assert.ok(list.has(eggs));
    assert.deepEqual(list.toBuy, []);
    assert.equal(list.clearingBought().has(eggs), false);
  });

  test('puts a bought ingredient back to buy when it is missing again', () => {
    const list = empty().adding(eggs).ticking(eggs).adding(eggs);

    assert.deepEqual(list.toBuy, [eggs]);
    assert.deepEqual(empty().adding(eggs).ticking(eggs).unticking(eggs).toBuy, [eggs]);
  });

  test('removes an ingredient', () => {
    assert.equal(empty().adding(eggs).removing(Ingredient.fromName('huevo')).has(eggs), false);
  });

  test('stays the same list through its primitives', () => {
    const list = empty().adding(eggs).adding(Ingredient.fromName('Leche')).ticking(eggs);
    const again = ShoppingList.fromPrimitives(list.toPrimitives());

    assert.ok(again.isEqualTo(list));
    assert.deepEqual(again.toPrimitives(), list.toPrimitives());
  });
});
