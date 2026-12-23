import { useEffect, useState } from 'react';

import type { AvatarPrimitives } from '@meal-today/account-domain';

import { drawAvatar } from '../draw-avatar';

const drawings = new Map<string, string>();

interface AvatarProps {
  avatar?: AvatarPrimitives;
  name: string;
  className: string;
}

/** A face drawn from the avatar; the first letter of the name until it is drawn, or without one. */
export function Avatar({ avatar, name, className }: AvatarProps) {
  const drawing = useDrawing(avatar);
  const frame = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-raised font-bold text-ink shadow-[0_2px_5px_rgba(35,64,58,0.2)] ${className}`;

  if (drawing) {
    return <img src={drawing} alt="" aria-hidden="true" className={frame} />;
  }

  return (
    <span aria-hidden="true" className={frame}>
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

function useDrawing(avatar?: AvatarPrimitives): string | undefined {
  const key = avatar && `${avatar.style}:${avatar.seed}`;
  const [, setDrawn] = useState<string>();

  useEffect(() => {
    if (!key || drawings.has(key)) {
      return;
    }
    const [style, seed] = key.split(':') as [AvatarPrimitives['style'], string];
    let isCurrent = true;

    drawAvatar({ style, seed })
      .then(drawing => {
        drawings.set(key, drawing);
        if (isCurrent) {
          setDrawn(key);
        }
      })
      .catch(console.error);

    return () => {
      isCurrent = false;
    };
  }, [key]);

  return key ? drawings.get(key) : undefined;
}
