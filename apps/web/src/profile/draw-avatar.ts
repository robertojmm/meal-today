import type { AvatarPrimitives } from '@meal-today/account-domain';

/** The colours of the app behind each face: mint, butter, coral, sky and lilac. */
export const AVATAR_BACKGROUNDS = ['bfe5d6', 'ffe58a', 'ffb3a7', 'b9d0ff', 'e0c8f7'];

// Each style is a chunk of its own, loaded the first time a face of it is drawn.
const DRAWERS = {
  lorelei: () => import('./styles/lorelei'),
  notionists: () => import('./styles/notionists'),
};

export async function drawAvatar({ style, seed }: AvatarPrimitives): Promise<string> {
  const { draw } = await DRAWERS[style]();

  return draw(seed);
}
