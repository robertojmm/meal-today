const COLORS = {
  red: ['#ff9c8a', '#e2483a', '#b8352a'],
  blue: ['#8fb8ff', '#3a6fe0', '#2a54b0'],
  green: ['#b8f08f', '#5fae34', '#3f8420'],
  yellow: ['#ffe88a', '#ffcf3f', '#d9a400'],
  purple: ['#e0c2fa', '#b57be6', '#8a55bd'],
  orange: ['#ffc48a', '#ff9f45', '#d97a1f'],
} as const;

export type PinColor = keyof typeof COLORS;
export const PIN_COLORS = Object.keys(COLORS) as PinColor[];

interface PinProps {
  color: PinColor;
  size?: 'big' | 'small';
}

/** A push pin seen from the side, stuck into the top of a note. */
export function Pin({ color, size = 'big' }: PinProps) {
  const [light, middle, dark] = COLORS[color];

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 46"
      className={`-translate-x-1/2 -rotate-[8deg] pointer-events-none absolute left-1/2 origin-bottom overflow-visible ${
        size === 'big' ? '-top-8 h-[46px] w-10' : '-top-[22px] h-[35px] w-[30px]'
      }`}
    >
      <ellipse cx="25" cy="43" rx="7" ry="2.5" fill="rgba(35,64,58,.25)" />
      <path d="M20 30 L23 43" stroke="#8a9a96" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="20" cy="28" rx="11" ry="4.5" fill={dark} />
      <path d="M13 12 L15 27 H25 L27 12 Z" fill={middle} />
      <ellipse cx="20" cy="12" rx="12" ry="6" fill={light} />
      <ellipse cx="16" cy="10.5" rx="4" ry="1.8" fill="rgba(255,255,255,.65)" />
    </svg>
  );
}
