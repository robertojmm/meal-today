const N_WITH_TILDE = 'ñ';
const PLACEHOLDER = '\u0000';
const SHORTEST_PLURAL = 4;
const CONSONANTS_BEFORE_ES = new Set(['l', 'n', 'r', 'd', 'j']);

export function tidyText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export function toMatchingKey(text: string): string {
  const plain = tidyText(text)
    .toLowerCase()
    .normalize('NFC')
    .replaceAll(N_WITH_TILDE, PLACEHOLDER)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll(PLACEHOLDER, N_WITH_TILDE);

  return plain.split(' ').map(toSingular).join(' ');
}

function toSingular(word: string): string {
  if (word.length < SHORTEST_PLURAL || !word.endsWith('s')) {
    return word;
  }
  if (word.endsWith('oes')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('es') && CONSONANTS_BEFORE_ES.has(word.at(-3) ?? '')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('ss') || word.endsWith('us')) {
    return word;
  }

  return word.slice(0, -1);
}
