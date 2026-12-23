import type { ReactNode } from 'react';

import { Pin, type PinColor } from './pin';

interface NoteProps {
  children: ReactNode;
  pin?: PinColor;
  tilt?: string;
  paper?: 'white' | 'yellow';
  className?: string;
}

/** A piece of paper held to the fridge door by a push pin. */
export function Note({
  children,
  pin = 'red',
  tilt = '-rotate-1',
  paper = 'white',
  className = '',
}: NoteProps) {
  return (
    <div
      className={`paper relative px-[18px] pt-7 pb-4 shadow-[0_6px_14px_rgba(35,64,58,0.18)] ${
        paper === 'yellow' ? 'bg-[#fff3a8]' : 'bg-surface'
      } ${tilt} ${className}`}
    >
      <Pin color={pin} />
      {children}
    </div>
  );
}
