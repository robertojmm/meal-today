const BUTTON =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-[14px] px-5 font-semibold disabled:cursor-default disabled:opacity-50';

export const MAIN_BUTTON = `${BUTTON} h-14 bg-ink text-lg text-raised hover:brightness-110`;
export const OTHER_BUTTON = `${BUTTON} h-14 border-[2.5px] border-ink bg-raised text-base text-ink hover:bg-surface`;
export const SMALL_MAIN_BUTTON = `${BUTTON} h-11 bg-ink text-sm text-raised hover:brightness-110`;
export const SMALL_OTHER_BUTTON = `${BUTTON} h-11 border-2 border-ink bg-raised text-sm text-ink hover:bg-surface`;
export const LINK_BUTTON =
  'inline-flex h-10 cursor-pointer items-center px-1 font-semibold text-sm underline underline-offset-4 disabled:cursor-default disabled:opacity-40';
export const ROUND_BUTTON =
  'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] bg-raised/65 text-ink hover:bg-raised';
export const FIELD_BOX =
  'flex items-center gap-2 rounded-[14px] border-2 border-line bg-raised focus-within:border-ink';
export const FIELD_INPUT =
  'min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-faint';
