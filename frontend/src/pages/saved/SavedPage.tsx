import { useSearchParams } from 'react-router';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PillRow, PillToggle } from '@/components/ui/PillToggle';
import { PageSpinner } from '@/components/ui/Spinner';
import { useFavourites } from '@/features/favourites/hooks';
import { ListingGrid } from '@/features/listings/ListingCard';
import { SavedSearchList } from '@/features/saved-searches/SavedSearchList';

/** Saved: hearted items, and saved searches with their email alerts (`?tab=searches`). */
export function SavedPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'searches' ? 'searches' : 'items';

  return (
    <Container size="wide" className="py-8 sm:py-10">
      <PageHeader
        title="Saved"
        description={
          tab === 'items'
            ? "Items you've hearted."
            : 'Searches you saved. We email you when new items match.'
        }
      />
      <PillRow label="What you saved">
        <PillToggle active={tab === 'items'} onClick={() => setParams({})}>
          Items
        </PillToggle>
        <PillToggle active={tab === 'searches'} onClick={() => setParams({ tab: 'searches' })}>
          Searches
        </PillToggle>
      </PillRow>
      <div className="mt-6">{tab === 'items' ? <SavedItems /> : <SavedSearchList />}</div>
    </Container>
  );
}

function SavedItems() {
  const { data: listings, isPending, isError } = useFavourites();
  return (
    <>
      {isPending && <PageSpinner />}
      {isError && <Alert tone="error">Couldn't load your saved items.</Alert>}
      {listings?.length === 0 && (
        <div className="rounded-2xl bg-surface px-6 py-14 text-center">
          <h2 className="text-lg font-semibold">Nothing saved yet</h2>
          <p className="mt-1 text-subtle">Tap the heart on any item to keep it here.</p>
          <ButtonLink to="/" className="mt-4">
            Browse listings
          </ButtonLink>
        </div>
      )}
      {listings && listings.length > 0 && <ListingGrid listings={listings} />}
    </>
  );
}
