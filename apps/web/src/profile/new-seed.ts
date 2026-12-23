const SEED_LENGTH = 10;

/** Another face: a seed of letters and digits, as the server accepts. */
export function newSeed(random: () => number = Math.random): string {
  return Array.from({ length: SEED_LENGTH }, () => Math.floor(random() * 36).toString(36)).join('');
}
