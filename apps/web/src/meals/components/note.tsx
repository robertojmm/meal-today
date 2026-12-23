import type { ReactNode } from 'react';

const PINS = {
  red: 'bg-[radial-gradient(circle_at_35%_35%,#ff9c8a,#e2483a)]',
  blue: 'bg-[radial-gradient(circle_at_35%_35%,#8fb8ff,#3a6fe0)]',
  green: 'bg-[radial-gradient(circle_at_35%_35%,#b8f08f,#5fae34)]',
};

interface NoteProps {
  children: ReactNode;
  pin?: keyof typeof PINS;
  tilt?: string;
  paper?: 'white' | 'yellow';
  className?: string;
}

/** A piece of paper held to the fridge door by a round magnet. */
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
      <span
        aria-hidden="true"
        className={`-top-3 -translate-x-1/2 absolute left-1/2 size-7 rounded-full shadow-[0_3px_4px_rgba(0,0,0,0.25)] ${PINS[pin]}`}
      />
      {children}
    </div>
  );
}
