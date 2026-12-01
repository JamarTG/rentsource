import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { Checkbox } from '@/components/ui/fields';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import {
  useDeleteSavedSearch,
  useSavedSearches,
  useToggleSearchAlerts,
} from '@/features/saved-searches/hooks';

export function SavedSearchesPage() {
  const { data, isPending, isError } = useSavedSearches();
  const toggle = useToggleSearchAlerts();
  const remove = useDeleteSavedSearch();

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="Saved searches"
        description="We email you when new listings match. Save a search from the results page."
      />
      {isPending && <PageSpinner />}
      {isError && <Alert tone="error">Your saved searches couldn't be loaded.</Alert>}
      {(toggle.error || remove.error) && (
        <Alert tone="error" className="mb-4">
          {(toggle.error ?? remove.error)?.message}
        </Alert>
      )}
      {data?.length === 0 && (
        <div className="rounded-2xl bg-surface px-6 py-14 text-center">
          <h2 className="text-lg font-semibold">No saved searches yet</h2>
          <p className="mt-1 text-subtle">
            Search for something you need, then press "Save search" to get an email when it's
            listed.
          </p>
          <ButtonLink to="/" variant="secondary" className="mt-4">
            Browse listings
          </ButtonLink>
        </div>
      )}
      <ul className="space-y-3">
        {data?.map((search) => (
          <li
            key={search.id}
            className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl bg-surface p-4"
          >
            <p className="min-w-0 flex-1 basis-64 font-semibold">{search.label}</p>
            <Checkbox
              label="Email me new matches"
              checked={search.emailAlerts}
              onChange={(e) => toggle.mutate({ id: search.id, emailAlerts: e.target.checked })}
            />
            <div className="flex gap-2">
              <ButtonLink
                to={`/?${new URLSearchParams(search.query)}`}
                variant="secondary"
                size="sm"
              >
                View results
              </ButtonLink>
              <Button
                variant="ghost"
                size="sm"
                className="!text-danger"
                onClick={() => remove.mutate(search.id)}
                disabled={remove.isPending}
              >
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Container>
  );
}
