const TWO_TO_THE_32 = 2 ** 32;

/** A number in (0, 1) that is always the same for the same text, and looks random. */
export function seededRandom(text: string): number {
  let first = 0xdeadbeef;
  let second = 0x41c6ce57;

  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 2654435761);
    second = Math.imul(second ^ code, 1597334677);
  }

  first =
    Math.imul(first ^ (first >>> 16), 2246822507) ^ Math.imul(second ^ (second >>> 13), 3266489909);

  return ((first >>> 0) + 0.5) / TWO_TO_THE_32;
}
