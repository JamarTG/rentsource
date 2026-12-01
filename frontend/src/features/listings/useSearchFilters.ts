import { useCallback, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { getPreferredParish, setPreferredParish } from '@/lib/preferredParish';

export const FILTER_KEYS = [
  'q',
  'category',
  'parish',
  'minPrice',
  'maxPrice',
  'period',
  'available',
  'delivery',
  'pickup',
  'new',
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
      if ('parish' in changes) setPreferredParish(changes.parish || null);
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

  const clear = useCallback(() => {
    setPreferredParish(null);
    setParams(new URLSearchParams());
  }, [setParams]);

  const activeCount = (
    [
      'parish',
      'minPrice',
      'maxPrice',
      'period',
      'available',
      'delivery',
      'pickup',
      'new',
    ] as const
  ).filter(
    (k) => filters[k],
  ).length;

  useEffect(() => {
    if (params.toString()) return;
    const parish = getPreferredParish();
    if (parish) setParams({ parish }, { replace: true });
  }, []);

  return { filters, apiQuery, update, clear, activeCount };
}
