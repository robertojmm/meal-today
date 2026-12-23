import { useSyncExternalStore } from 'react';

export const THEME_CHOICES = ['system', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

// The same key and colours as the script in index.html, which applies the theme before the first paint.
const KEY = 'meal-today:theme';
const BAR_COLOURS = { light: '#dcefe7', dark: '#11231f' };
const SYSTEM_DARK = '(prefers-color-scheme: dark)';

const listeners = new Set<() => void>();

export function themeChoice(): ThemeChoice {
  const stored = localStorage.getItem(KEY);

  return THEME_CHOICES.find(choice => choice === stored) ?? 'system';
}

export function chooseTheme(choice: ThemeChoice): void {
  if (choice === 'system') {
    localStorage.removeItem(KEY);
  } else {
    localStorage.setItem(KEY, choice);
  }
  applyTheme();
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Sets the theme on the page: `data-theme` for the styles, and the declared colour scheme, so that
 * browsers which darken pages by themselves, such as Samsung Internet, leave this one alone.
 */
export function applyTheme(): void {
  const choice = themeChoice();
  const theme = choice === 'system' ? (matchMedia(SYSTEM_DARK).matches ? 'dark' : 'light') : choice;
  const root = document.documentElement;

  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOURS[theme]);
}

/** Keeps following the system while the choice is automatic. */
export function followSystemTheme(): void {
  matchMedia(SYSTEM_DARK).addEventListener('change', applyTheme);
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(listener => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, themeChoice);
}
