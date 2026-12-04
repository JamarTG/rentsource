import { Link } from 'react-router';
import { searchHref } from '@/features/listings/useSearchFilters';
import { BellIcon, BookmarkIcon, XIcon } from '@/components/ui/icons';
import { useCurrentUser } from '@/features/auth/hooks';
import {
  sameQuery,
  useDeleteSavedSearch,
  useSavedSearches,
  useSaveSearch,
  useToggleSearchAlerts,
} from './hooks';

export function SaveSearchToggle({ query }: { query: Record<string, string> }) {
  const { data: user } = useCurrentUser();
  const saved = useSavedSearches();
  const save = useSaveSearch();
  const remove = useDeleteSavedSearch();
  if (!user || Object.keys(query).length === 0) return null;

  const match = saved.data?.find((s) => sameQuery(s.query, query));
  const busy = save.isPending || remove.isPending;
  return (
    <button
      type="button"
      onClick={() => (match ? remove.mutate(match.id) : save.mutate(query))}
      disabled={busy}
      aria-pressed={Boolean(match)}
      aria-label={match ? 'Remove saved search' : 'Save this search'}
      title={match ? 'Saved. You get an email when new items match' : 'Save this search'}
      className="flex shrink-0 items-center px-3 text-ink hover:text-brand-strong disabled:opacity-50"
    >
      <BookmarkIcon
        key={match ? 'saved' : 'not-saved'}
        className={`size-5 ${match ? 'motion-safe:animate-pop' : ''}`}
        filled={Boolean(match)}
      />
    </button>
  );
}

export function SavedSearchesMenu({ onPick }: { onPick: () => void }) {
  const saved = useSavedSearches();
  const toggle = useToggleSearchAlerts();
  const remove = useDeleteSavedSearch();
  if (!saved.data?.length) return null;

  return (
    <div className="absolute inset-x-0 top-full z-40 mt-2 origin-top border border-line bg-white py-1 shadow-lg motion-safe:animate-menu-in">
      <p className="px-3 pb-1 pt-1 text-xs font-semibold text-subtle">Saved searches</p>
      <ul>
        {saved.data.map((s) => (
          <li key={s.id} className="flex items-center gap-1 px-2 hover:bg-surface">
            <Link
              to={searchHref(s.query)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onPick}
              className="min-w-0 flex-1 truncate px-3 py-2 text-sm"
            >
              {s.label}
            </Link>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggle.mutate({ id: s.id, emailAlerts: !s.emailAlerts })}
              aria-pressed={s.emailAlerts}
              aria-label={s.emailAlerts ? 'Turn off email alerts' : 'Turn on email alerts'}
              title={
                s.emailAlerts ? 'Email alerts on (at most one email a day)' : 'Email alerts off'
              }
              className={`rounded-full p-2 ${s.emailAlerts ? 'text-brand-strong' : 'text-ink/30'} hover:bg-white`}
            >
              <BellIcon className="size-4" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => remove.mutate(s.id)}
              aria-label="Delete saved search"
              className="rounded-full p-2 text-subtle hover:bg-white hover:text-ink"
            >
              <XIcon className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <Link
        to="/my/saved?tab=searches"
        onMouseDown={(e) => e.preventDefault()}
        onClick={onPick}
        className="mt-1 block border-t border-line px-5 pb-1.5 pt-2.5 text-sm font-semibold text-brand-strong hover:bg-surface"
      >
        Manage saved searches
      </Link>
    </div>
  );
}
