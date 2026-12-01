import { Link } from 'react-router';
import { formatDate, type OwnerListing } from '@rentsource/shared';
import { Alert } from '@/components/ui/Alert';
import { ButtonLink } from '@/components/ui/Button';
import { PageSpinner } from '@/components/ui/Spinner';
import { useMyListings } from '@/features/my-listings/hooks';
import { PromotionBadges } from '@/features/my-listings/PromotionBadges';
import { StatusBadge } from '@/features/my-listings/StatusBadge';
import { AvailabilitySwitch } from '@/features/my-listings/AvailabilitySwitch';
import { PhotoLabels } from '@/features/listings/PhotoLabels';
import { Container } from '@/components/ui/Container';
import { PageHeader } from '@/components/ui/PageHeader';
import { CardPhotos } from '@/features/listings/CardPhotos';
import { LISTING_GRID } from '@/features/listings/ListingCard';
import { locationLabel, priceParts } from '@/features/listings/format';
import { useParishes } from '@/features/catalog/hooks';

export function MyListingsPage() {
  const { data: listings, isPending, isError } = useMyListings();

  return (
    <Container className="py-8 sm:py-10">
      <PageHeader
        title="My listings"
        description="Everything you've listed for rent."
        action={<ButtonLink to="/my/listings/new">List an item</ButtonLink>}
      />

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

function MyListingCard({ listing }: { listing: OwnerListing }) {
  const { data: parishes } = useParishes();
  const parishName = parishes?.find((p) => p.id === listing.parishId)?.name ?? '';
  const href = `/my/listings/${listing.id}`;
  const price = priceParts(listing.priceCents, listing.pricePeriod);
  const note = statusNote(listing);

  return (
    <li className="group flex w-full flex-col">
      <CardPhotos
        photos={listing.photos}
        href={href}
        title={listing.title}
        dimmed={listing.availabilityStatus === 'unavailable'}
        overlay={<PhotoLabels status={listing.availabilityStatus} />}
      />
      <Link to={href} className="flex flex-1 flex-col pt-2.5">
        <span className="mb-1 flex flex-wrap gap-1.5">
          <StatusBadge status={listing.status} />
          <PromotionBadges promotions={listing.promotions} />
        </span>
        <h3 className="line-clamp-2 text-[0.9375rem] leading-snug text-ink group-hover:underline">
          {listing.title}
        </h3>
        <p className="mt-1 text-lg font-bold leading-tight">
          {price.amount} <span className="text-sm font-medium text-subtle">{price.period}</span>
        </p>
        {parishName && (
          <p className="mt-0.5 text-[0.8125rem] text-subtle">
            {locationLabel(listing.area, parishName)}
          </p>
        )}
        {note && <p className="mt-1 text-[0.8125rem] text-subtle">{note}</p>}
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
      <AvailabilitySwitch listing={listing} />
      <div className="mt-3 flex flex-wrap gap-2">
        <ButtonLink to={href} variant="secondary" size="sm">
          Manage
        </ButtonLink>
        {(listing.status === 'pending_payment' || listing.status === 'expired') && (
          <ButtonLink to={`${href}/checkout`} size="sm">
            {listing.status === 'expired' ? 'Renew' : 'Publish'}
          </ButtonLink>
        )}
      </div>
    </li>
  );
}
