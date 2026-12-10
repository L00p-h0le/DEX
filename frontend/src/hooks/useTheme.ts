import { useSyncExternalStore } from 'react';
import { appKit } from '../config/wallet';

export type Theme = 'light' | 'dark';
const KEY = 'unidex.theme';

function initial(): Theme {
  const stored = localStorage.getItem(KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

let current: Theme = initial();
const listeners = new Set<() => void>();

function apply(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  appKit?.setThemeMode(theme); // keep the wallet modal in sync (no-op without AppKit)
}
apply(current);

export function setTheme(theme: Theme) {
  current = theme;
  localStorage.setItem(KEY, theme);
  apply(theme);
  listeners.forEach((l) => l());
}

export function useTheme() {
  const theme = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );
  return { theme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}
