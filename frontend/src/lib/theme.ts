import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

// The inline script in index.html repeats this key and rule to set the theme before first paint.
const THEME_KEY = 'orgtrack-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

// Only set when storage refuses the write, so the pick still holds until a reload.
let unsavedChoice: Theme | null = null;
const listeners = new Set<() => void>();

function chosenTheme(): Theme | null {
  if (unsavedChoice) return unsavedChoice;
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : null;
  } catch {
    return null;
  }
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  listeners.forEach((listener) => listener());
}

function applyCurrent() {
  apply(chosenTheme() ?? (window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light'));
}

/** Applies the theme and keeps following the device setting while nothing has been picked. */
export function watchTheme(): () => void {
  const media = window.matchMedia?.(DARK_QUERY);
  media?.addEventListener('change', applyCurrent);
  applyCurrent();
  return () => media?.removeEventListener('change', applyCurrent);
}

/** Switches the theme and remembers it on this device. */
export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
    unsavedChoice = null;
  } catch {
    unsavedChoice = theme;
  }
  apply(theme);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const appliedTheme = (): Theme =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

/** The theme on screen now. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, appliedTheme);
}

// Started on import so pages without the toggle, such as sign-in, also follow the device.
watchTheme();
