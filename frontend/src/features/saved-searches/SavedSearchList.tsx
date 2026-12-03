import { Link } from 'react-router';
import { formatRelativeDays, MAX_SAVED_SEARCHES, type SavedSearch } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { BellIcon, BookmarkIcon } from '@/components/ui/icons';
import { PageSpinner } from '@/components/ui/Spinner';
import { useDeleteSavedSearch, useSavedSearches, useToggleSearchAlerts } from './hooks';

/** The full list of saved searches: open the results, switch email alerts, delete. */
export function SavedSearchList() {
  const { data: searches, isPending, isError } = useSavedSearches();

  if (isPending) return <PageSpinner />;
  if (isError) return <Alert tone="error">Couldn't load your saved searches.</Alert>;
  if (searches.length === 0) {
    return (
      <div className="rounded-2xl bg-surface px-6 py-14 text-center">
        <h2 className="text-lg font-semibold">No saved searches yet</h2>
        <p className="mx-auto mt-1 max-w-md text-subtle">
          Search for something, then tap <BookmarkIcon className="inline size-4 align-[-0.15em]" />
          <span className="sr-only">the bookmark</span> beside the search bar. We'll email you when
          new items match.
        </p>
        <ButtonLink to="/" className="mt-4">
          Browse listings
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-line border-y border-line">
        {searches.map((search) => (
          <SavedSearchRow key={search.id} search={search} />
        ))}
      </ul>
      <p className="mt-3 text-[0.8125rem] text-subtle">
        {searches.length} of {MAX_SAVED_SEARCHES} saved searches. Alerts come at most once every 30
        minutes, only when something new matches.
      </p>
    </>
  );
}

function SavedSearchRow({ search }: { search: SavedSearch }) {
  const toggle = useToggleSearchAlerts();
  const remove = useDeleteSavedSearch();
  const results = `/?${new URLSearchParams(search.query)}`;

  return (
    <li className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:gap-4">
      <Link to={results} className="group min-w-0 flex-1">
        <h2 className="truncate font-semibold group-hover:underline" title={search.label}>
          {search.label}
        </h2>
        <p className="mt-0.5 text-[0.8125rem] text-subtle">
          Saved {formatRelativeDays(search.createdAt)}
          {' · '}
          {search.emailAlerts ? (
            <span className="font-semibold text-brand-strong">Email alerts on</span>
          ) : (
            'Email alerts off'
          )}
        </p>
      </Link>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="secondary"
          size="xs"
          onClick={() => toggle.mutate({ id: search.id, emailAlerts: !search.emailAlerts })}
          disabled={toggle.isPending}
          aria-pressed={search.emailAlerts}
        >
          <BellIcon className="size-4" />
          {search.emailAlerts ? 'Turn off alerts' : 'Turn on alerts'}
        </Button>
        <Button
          variant="ghost"
          size="xs"
          onClick={() => remove.mutate(search.id)}
          disabled={remove.isPending}
          aria-label={`Delete saved search: ${search.label}`}
        >
          Delete
        </Button>
      </div>
    </li>
  );
}
