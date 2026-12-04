import { useCallback, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { searchPath } from '@rentsource/shared';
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
 * Category and parish live in the path (/rent/generators/st-catherine), because those are
 * the pages people find on Google; everything else is in the query string. Returns null when
 * the address isn't a search page.
 */
export function parseSearchPath(pathname: string): { category?: string; parish?: string } | null {
  if (pathname === '/') return {};
  const parts = pathname.replace(/\/+$/, '').split('/').slice(1);
  if (parts[0] !== 'rent' || parts.length < 2 || parts.length > 3) return null;
  if (parts[1] === 'in') return parts.length === 3 ? { parish: parts[2] } : null;
  return { category: parts[1], parish: parts[2] };
}

/** Every filter in effect at this address: from the path and the query string. */
export function readFilters(pathname: string, params: URLSearchParams): Filters {
  const fromPath = parseSearchPath(pathname) ?? {};
  const result: Filters = {};
  for (const key of FILTER_KEYS) {
    const value =
      (key === 'category' || key === 'parish' ? fromPath[key] : undefined) ?? params.get(key);
    if (value) result[key] = value;
  }
  return result;
}

/** The address for a set of filters, e.g. /rent/generators/st-ann?sort=newest. */
export function searchHref(filters: Filters): string {
  const query = new URLSearchParams();
  for (const key of FILTER_KEYS) {
    if (key !== 'category' && key !== 'parish' && filters[key]) query.set(key, filters[key]!);
  }
  const path = searchPath(filters.category, filters.parish);
  return query.size ? `${path}?${query}` : path;
}

/**
 * Search filters live in the address, so results can be shared, bookmarked, found on Google
 * and the back button works. Changing any filter (other than the page) returns to page 1.
 */
export function useSearchFilters() {
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const filters = useMemo(() => readFilters(pathname, params), [pathname, params]);

  /** Canonical query string for the API (only known keys, stable order). */
  const apiQuery = useMemo(() => {
    const query = new URLSearchParams();
    for (const key of FILTER_KEYS) if (filters[key]) query.set(key, filters[key]!);
    return query.toString();
  }, [filters]);

  const update = useCallback(
    (changes: Filters) => {
      if ('parish' in changes) setPreferredParish(changes.parish || null);
      const next: Filters = { ...filters, ...changes };
      if (!('page' in changes)) delete next.page;
      navigate(searchHref(next), { preventScrollReset: true });
    },
    [filters, navigate],
  );

  const clear = useCallback(() => {
    setPreferredParish(null);
    navigate('/');
  }, [navigate]);

  const activeCount = (
    ['parish', 'minPrice', 'maxPrice', 'period', 'available', 'delivery', 'pickup', 'new'] as const
  ).filter((k) => filters[k]).length;

  useEffect(() => {
    if (pathname !== '/' || params.size) return;
    const parish = getPreferredParish();
    if (parish) navigate(searchHref({ parish }), { replace: true });
  }, []);

  return { filters, apiQuery, update, clear, activeCount };
}
