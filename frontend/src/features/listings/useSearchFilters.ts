import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

export const FILTER_KEYS = [
  'q',
  'category',
  'parish',
  'minPrice',
  'maxPrice',
  'period',
  'available',
  'sort',
  'page',
] as const;
export type FilterKey = (typeof FILTER_KEYS)[number];
export type Filters = Partial<Record<FilterKey, string>>;

/**
 * Search filters live in the URL, so results can be shared, bookmarked, and the back
 * button works. Changing any filter (other than the page) returns to page 1.
 */
export function useSearchFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo(() => {
    const result: Filters = {};
    for (const key of FILTER_KEYS) {
      const value = params.get(key);
      if (value) result[key] = value;
    }
    return result;
  }, [params]);

  /** Canonical query string for the API (only known keys, stable order). */
  const apiQuery = useMemo(() => {
    const query = new URLSearchParams();
    for (const key of FILTER_KEYS) if (filters[key]) query.set(key, filters[key]!);
    return query.toString();
  }, [filters]);

  const update = useCallback(
    (changes: Filters) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          if (!('page' in changes)) next.delete('page');
          return next;
        },
        { preventScrollReset: true },
      );
    },
    [setParams],
  );

  const clear = useCallback(() => setParams(new URLSearchParams()), [setParams]);

  const activeCount = (['parish', 'minPrice', 'maxPrice', 'period', 'available'] as const).filter(
    (k) => filters[k],
  ).length;

  return { filters, apiQuery, update, clear, activeCount };
}
