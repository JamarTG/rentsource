import { Link, useLocation } from 'react-router';
import { BookmarkIcon } from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import type { Filters } from '@/features/listings/useSearchFilters';
import { sameQuery, useSavedSearches, useSaveSearch } from './hooks';

const pill =
  'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors';

export function SaveSearchButton({ filters }: { filters: Filters }) {
  const { data: user } = useCurrentUser();
  const location = useLocation();
  const saved = useSavedSearches();
  const save = useSaveSearch();
  const { sort: _sort, page: _page, ...rest } = filters;
  const query = Object.fromEntries(Object.entries(rest).filter(([, v]) => v)) as Record<
    string,
    string
  >;
  if (Object.keys(query).length === 0) return null;

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return (
      <Link to={`/login?next=${next}`} className={`${pill} border-ink/50 hover:border-ink`}>
        <BookmarkIcon className="size-4" />
        Save search
      </Link>
    );
  }

  const already = saved.data?.find((s) => sameQuery(s.query, query));
  if (already || save.isSuccess) {
    return (
      <Link
        to="/my/saved-searches"
        className={`${pill} border-ink bg-ink text-white`}
        title="You'll get an email when new listings match"
      >
        <BookmarkIcon className="size-4" filled />
        Saved
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={() => save.mutate(query)}
      disabled={save.isPending}
      title="Get an email when new listings match this search"
      className={`${pill} border-ink/50 hover:border-ink disabled:opacity-60`}
    >
      <BookmarkIcon className="size-4" />
      Save search
    </button>
  );
}
