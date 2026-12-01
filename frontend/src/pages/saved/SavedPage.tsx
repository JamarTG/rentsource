import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { PageSpinner } from '@/components/ui/Spinner';
import { useFavourites } from '@/features/favourites/hooks';
import { ListingGrid } from '@/features/listings/ListingCard';

export function SavedPage() {
  const { data: listings, isPending, isError } = useFavourites();

  return (
    <Container size="wide" className="py-8 sm:py-10">
      <PageHeader title="Saved" description="Items you've hearted." />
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
    </Container>
  );
}
