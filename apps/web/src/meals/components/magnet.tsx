import type { ComponentProps } from 'react';

import { seededRandom, toMatchingKey } from '@meal-today/meals-domain';

const COLOURS = [
  'bg-[#ffcf3f] text-[#3a2a00]',
  'bg-[#ff7a6b] text-white',
  'bg-[#5b8def] text-white',
  'bg-[#9ad86b] text-[#1f3a12]',
  'bg-[#c58cf2] text-white',
  'bg-white text-[#23403a]',
  'bg-[#ff9f45] text-[#3a1d00]',
];
const TILTS = ['-rotate-3', 'rotate-2', '-rotate-1', 'rotate-3', '-rotate-2', 'rotate-1'];

/** Each ingredient keeps its colour and tilt on every screen. */
export function magnetLook(name: string): string {
  const random = seededRandom(`magnet:${toMatchingKey(name)}`);

  return `${COLOURS[Math.floor(random * COLOURS.length)]} ${TILTS[Math.floor(random * 997) % TILTS.length]}`;
}

interface MagnetProps extends ComponentProps<'button'> {
  name: string;
}

export function Magnet({ name, className = '', children, ...button }: MagnetProps) {
  return (
    <button
      type="button"
      className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] px-3 font-semibold text-[15px] shadow-[0_3px_0_rgba(35,64,58,0.25)] transition-transform hover:-translate-y-0.5 disabled:cursor-default ${magnetLook(name)} ${className}`}
      {...button}
    >
      {children ?? name}
    </button>
  );
}
