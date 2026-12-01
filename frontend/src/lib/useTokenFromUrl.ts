import { useState } from 'react';

/**
 * Reads `?token=` once, then removes it from the address bar so it isn't kept in
 * browser history or leaked when the page is shared or bookmarked.
 */
export function useTokenFromUrl(): string | null {
  const [token] = useState(() => {
    const url = new URL(window.location.href);
    const value = url.searchParams.get('token');
    if (value) {
      url.searchParams.delete('token');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    return value;
  });
  return token;
}
