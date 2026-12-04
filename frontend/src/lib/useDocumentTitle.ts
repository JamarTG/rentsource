import { useEffect } from 'react';

/**
 * Keeps the tab title in step while moving around the app. The first page load already has
 * the right title from the server; titles come from shared/src/seo.ts so the two always match.
 * null = leave the title as it is (e.g. while the page loads).
 */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
}
