import { Link } from 'react-router';
import type { OwnerListing } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { Button, ButtonLink } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { useListingAction, useMyListings } from '@/features/my-listings/hooks';
import { ListingStatusLine } from '@/features/my-listings/ListingStatusLine';
import { ListingStatusPhotoLabel } from '@/features/my-listings/ListingStatusPhotoLabel';
import { AvailabilitySwitch } from '@/features/my-listings/AvailabilitySwitch';
import { PhotoLabels } from '@/features/listings/PhotoLabels';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { CardPhotos } from '@/features/listings/CardPhotos';
import { LISTING_GRID } from '@/features/listings/ListingCard';
import { priceParts } from '@/features/listings/format';
import { useParishes } from '@/features/catalog/hooks';
import { GettingStarted } from '@/features/onboarding/GettingStarted';

export function MyListingsPage() {
  const { data: listings, isPending, isError } = useMyListings();

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="My listings"
        description="Everything you've listed for rent."
        action={<ButtonLink to="/my/listings/new">List an item</ButtonLink>}
      />
      <GettingStarted className="mb-8" />

      <div>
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
          <ul className={LISTING_GRID}>
            {listings.map((listing) => (
              <MyListingCard key={listing.id} listing={listing} />
            ))}
          </ul>
        )}
      </div>
    </Container>
  );
}

function MyListingCard({ listing }: { listing: OwnerListing }) {
  const { data: parishes } = useParishes();
  const parishName = parishes?.find((p) => p.id === listing.parishId)?.name ?? '';
  const href = `/my/listings/${listing.id}`;
  const renew = useListingAction(listing.id);
  const price = priceParts(listing.priceCents, listing.pricePeriod);

  return (
    <li className="group flex w-full flex-col">
      <CardPhotos
        photos={listing.photos}
        href={href}
        title={listing.title}
        dimmed={listing.availabilityStatus === 'unavailable'}
        overlay={
          <>
            {/* Available/unavailable only matters once renters can see it. */}
            {(listing.status === 'active' || listing.status === 'paused') && (
              <PhotoLabels status={listing.availabilityStatus} />
            )}
            <ListingStatusPhotoLabel status={listing.status} />
          </>
        }
      />
      <Link to={href} className="flex flex-1 flex-col pt-2.5">
        <h3
          className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug text-ink group-hover:underline"
          title={listing.title}
        >
          {listing.title}
        </h3>
        <p className="mt-1 text-lg font-bold leading-tight">
          {price.amount} <span className="text-sm font-medium text-subtle">{price.period}</span>
        </p>
        {parishName && <p className="mt-0.5 text-[0.8125rem] text-subtle">{parishName}</p>}
        <ListingStatusLine listing={listing} className="mt-1" />
      </Link>
      {listing.moderationReason && (
        <Alert
          tone={listing.status === 'suspended' ? 'error' : 'warning'}
          title={listing.status === 'suspended' ? 'Suspended' : 'Changes needed'}
          className="mt-2"
        >
          {listing.moderationReason}
        </Alert>
      )}
      {(listing.status === 'active' || listing.status === 'paused') && (
        <AvailabilitySwitch listing={listing} />
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <ButtonLink to={href} variant="secondary" size="sm">
          Manage
        </ButtonLink>
        {listing.status === 'expired' && (
          <Button size="sm" onClick={() => renew.mutate('renew')} loading={renew.isPending}>
            Put back up for free
          </Button>
        )}
      </div>
    </li>
  );
}
