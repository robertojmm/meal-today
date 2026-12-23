// The app's mark: a serving cloche lifting off its plate. Inside a `group`, hovering or
// pressing the group lifts the lid a little more, and `isOpen` lifts it all the way, as when
// the dish is about to be served. The same drawing is design/icon/*.svg.
const LID_HINGE = { transformBox: 'view-box', transformOrigin: '112px 366px' } as const;

export const OPENING_IN_MS = 520;

export function Cloche({
  className = '',
  isOpen = false,
}: {
  className?: string;
  isOpen?: boolean;
}) {
  return (
    <svg viewBox="60 150 400 290" aria-hidden="true" className={`overflow-visible ${className}`}>
      <ellipse cx="256" cy="396" rx="184" ry="26" fill="rgba(35,64,58,0.16)" />
      <ellipse cx="256" cy="384" rx="180" ry="24" fill="#ffffff" stroke="#a9c6ba" strokeWidth="5" />
      <g
        stroke="#ffcf3f"
        strokeWidth="12"
        strokeLinecap="round"
        className={`transition-opacity duration-300 group-hover:opacity-100 group-active:opacity-100 ${isOpen ? 'opacity-100' : 'opacity-70'}`}
      >
        <line x1="372" y1="338" x2="410" y2="318" />
        <line x1="356" y1="318" x2="378" y2="284" />
        <line x1="384" y1="356" x2="426" y2="354" />
      </g>
      <g
        style={LID_HINGE}
        className={
          isOpen
            ? '-translate-y-3 -rotate-[42deg] transition-transform duration-[520ms] ease-[cubic-bezier(0.34,1.4,0.64,1)] motion-reduce:transition-none'
            : '-rotate-[11deg] transition-transform duration-300 group-hover:-rotate-[16deg] group-active:-rotate-[24deg] motion-reduce:transition-none'
        }
      >
        <path
          d="M126 352 A130 130 0 0 1 386 352 Z"
          fill="#fffdf4"
          stroke="var(--color-ink)"
          strokeWidth="16"
          strokeLinejoin="round"
        />
        <path
          d="M168 300 A96 96 0 0 1 222 240"
          fill="none"
          stroke="#dcefe7"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <rect x="102" y="346" width="308" height="22" rx="11" fill="var(--color-ink)" />
        <circle cx="256" cy="206" r="20" fill="#e2483a" />
      </g>
    </svg>
  );
}
