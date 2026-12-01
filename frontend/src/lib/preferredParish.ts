import { useSyncExternalStore } from 'react';

const KEY = 'rentsource:parish';
const listeners = new Set<() => void>();

export function getPreferredParish(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setPreferredParish(slug: string | null): void {
  try {
    if (slug) localStorage.setItem(KEY, slug);
    else localStorage.removeItem(KEY);
  } catch {
    return;
  }
  for (const listener of listeners) listener();
}

export function usePreferredParish(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getPreferredParish,
    () => null,
  );
}
