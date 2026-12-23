import { Cloche } from './cloche';

export function Logo({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-bold text-ink tracking-[-0.01em] ${className}`}
    >
      <Cloche className="h-[1.4em] w-auto" />
      meal today
    </span>
  );
}
