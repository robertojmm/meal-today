import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { tidyText, toMatchingKey } from './matching-key';

describe('toMatchingKey', () => {
  test('ignores case, accents and extra spaces', () => {
    assert.equal(toMatchingKey('  Limón   Exprimido '), toMatchingKey('limon exprimido'));
    assert.equal(toMatchingKey('ATÚN'), 'atun');
  });

  test('keeps the ñ, which is a letter of its own', () => {
    assert.equal(toMatchingKey('Piña'), 'piña');
    assert.notEqual(toMatchingKey('año'), toMatchingKey('ano'));
  });

  test('matches the singular and the plural of common words', () => {
    for (const [plural, singular] of [
      ['tomates', 'tomate'],
      ['huevos', 'huevo'],
      ['lentejas', 'lenteja'],
      ['panes', 'pan'],
      ['limones', 'limón'],
      ['flores', 'flor'],
      ['mejillones', 'mejillón'],
      ['eggs', 'egg'],
      ['onions', 'onion'],
      ['tomatoes', 'tomato'],
    ]) {
      assert.equal(toMatchingKey(plural), toMatchingKey(singular), plural);
    }
  });

  test('works word by word', () => {
    assert.equal(toMatchingKey('Dientes de ajos'), toMatchingKey('diente de ajo'));
  });

  test('leaves short words and those that are not plurals alone', () => {
    assert.equal(toMatchingKey('gas'), 'gas');
    assert.equal(toMatchingKey('arroz'), 'arroz');
    assert.equal(toMatchingKey('cuscús'), 'cuscus');
    assert.equal(toMatchingKey('glass'), 'glass');
  });
});

describe('tidyText', () => {
  test('trims and joins spaces, keeping how it was written', () => {
    assert.equal(tidyText('  Pollo   al  Curry '), 'Pollo al Curry');
  });
});
