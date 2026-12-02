import { useSyncExternalStore } from 'react';

/**
 * Light / dark / follow-the-device theme. The choice is stored in localStorage; the
 * `dark` class on <html> drives the colours (see styles/index.css). index.html applies
 * the stored choice before the first paint, so pages never flash white in dark mode.
 */
export type ThemePreference = 'light' | 'dark' | 'system';

const KEY = 'rentsource:theme';
const listeners = new Set<() => void>();
const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

export function getThemePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

function applyTheme(): void {
  const preference = getThemePreference();
  const dark = preference === 'dark' || (preference === 'system' && systemDark());
  document.documentElement.classList.toggle('dark', dark);
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    if (preference === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, preference);
  } catch {
    // Private mode: still switch for this visit.
  }
  applyTheme();
  for (const listener of listeners) listener();
}

/** Keeps "system" in step when the device switches between light and dark (e.g. at sunset). */
export function watchSystemTheme(): void {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  // Another tab changed the choice.
  window.addEventListener('storage', (event) => {
    if (event.key !== KEY) return;
    applyTheme();
    for (const listener of listeners) listener();
  });
}

/** Whether the page is dark right now (an explicit choice, or the device's setting). */
export function isDarkNow(): boolean {
  return document.documentElement.classList.contains('dark');
}

/** Flips between light and dark, and remembers the choice from then on. */
export function toggleTheme(): void {
  setThemePreference(isDarkNow() ? 'light' : 'dark');
}

/** True while dark mode is showing; re-renders when it changes, including device changes. */
export function useIsDark(): boolean {
  return useSyncExternalStore(
    (listener) => {
      const observer = new MutationObserver(listener);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      return () => observer.disconnect();
    },
    isDarkNow,
    () => false,
  );
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getThemePreference,
    () => 'system',
  );
}
