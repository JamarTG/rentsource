import { Link } from 'react-router';
import { formatDate, formatJMD, PRICE_PERIOD_LABELS, type OwnerListing } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMyListings } from '@/features/my-listings/hooks';
import { StatusBadge } from '@/features/my-listings/StatusBadge';

export function MyListingsPage() {
  const { data: listings, isPending, isError } = useMyListings();

  return (
    <Container className="py-8 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My listings</h1>
          <p className="mt-1 text-subtle">Everything you've listed for rent.</p>
        </div>
        <ButtonLink to="/my/listings/new">List an item</ButtonLink>
      </div>

      <div className="mt-6">
        {isPending && <PageSpinner />}
        {isError && (
          <Alert tone="error">Your listings couldn't be loaded. Please refresh the page.</Alert>
        )}
        {listings?.length === 0 && (
          <div className="rounded-2xl bg-surface px-6 py-14 text-center">
            <h2 className="text-lg font-semibold">You haven't listed anything yet</h2>
            <p className="mt-1 text-subtle">
              Tools, speakers, tents, cameras: earn from things you already own.
            </p>
            <ButtonLink to="/my/listings/new" className="mt-4">
              List your first item
            </ButtonLink>
          </div>
        )}
        {listings && listings.length > 0 && (
          <ul className="space-y-3">
            {listings.map((listing) => (
              <MyListingRow key={listing.id} listing={listing} />
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}

function statusNote(listing: OwnerListing): string | null {
  switch (listing.status) {
    case 'draft':
      return listing.photos.length
        ? 'Ready to submit for review.'
        : 'Add photos, then submit for review.';
    case 'pending_review':
      return 'We are reviewing your listing. You will get an email when it is approved.';
    case 'pending_payment':
      return 'Approved. Choose a listing period to publish it.';
    case 'active':
      return listing.expiresAt ? `Live until ${formatDate(listing.expiresAt)}.` : null;
    case 'paused':
      return 'Hidden from renters. Resume it any time before it expires.';
    case 'expired':
      return 'No longer visible to renters.';
    default:
      return null;
  }
}

function MyListingRow({ listing }: { listing: OwnerListing }) {
  const cover = listing.photos[0];
  const note = statusNote(listing);
  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex gap-4">
        <Link to={`/my/listings/${listing.id}`} className="shrink-0">
          {cover ? (
            <img
              src={cover.thumbUrl}
              alt=""
              className="h-20 w-28 rounded-lg object-cover sm:h-24 sm:w-32"
            />
          ) : (
            <div className="flex h-20 w-28 items-center justify-center rounded-lg bg-surface text-xs text-muted sm:h-24 sm:w-32">
              No photo
            </div>
          )}
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={listing.status} />
          </div>
          <Link
            to={`/my/listings/${listing.id}`}
            className="mt-1 block truncate font-semibold hover:underline"
          >
            {listing.title}
          </Link>
          <p className="text-sm text-subtle">
            {formatJMD(listing.priceCents)} {PRICE_PERIOD_LABELS[listing.pricePeriod]}
          </p>
          {note && <p className="mt-1 text-sm text-subtle">{note}</p>}
        </div>
        <div className="hidden shrink-0 sm:block">
          <ButtonLink to={`/my/listings/${listing.id}`} variant="secondary">
            Manage
          </ButtonLink>
        </div>
      </div>
      {listing.moderationReason && (
        <Alert
          tone={listing.status === 'suspended' ? 'error' : 'warning'}
          title={listing.status === 'suspended' ? 'Suspended' : 'Changes needed'}
          className="mt-3"
        >
          {listing.moderationReason}
        </Alert>
      )}
    </li>
  );
}
