import { Link } from 'react-router';
import { formatJMD, NEW_LISTING_DAYS, timeAgo, type ListingSummary } from '@rentsource/shared';
import { priceParts } from './format';
import { CardPhotos } from './CardPhotos';
import { PhotoLabels } from './PhotoLabels';
import { FavouriteButton } from '@/features/favourites/FavouriteButton';

export const LISTING_GRID =
  'grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))]';

/** Published in the last few days: shown with a "New listing" tag, as on eBay. */
function isNewListing(listing: ListingSummary): boolean {
  if (!listing.publishedAt) return false;
  return Date.now() - Date.parse(listing.publishedAt) < NEW_LISTING_DAYS * 86_400_000;
}

function NewLabel({ listing }: { listing: ListingSummary }) {
  if (!isNewListing(listing)) return null;
  return (
    <span className="mb-0.5 text-[0.6875rem] font-bold uppercase tracking-wide text-brand-strong">
      New
    </span>
  );
}

function DeliveryLine({ listing }: { listing: ListingSummary }) {
  if (!listing.deliveryAvailable) return null;
  const fee = listing.deliveryFeeCents;
  if (fee === 0) return <p className="text-[0.8125rem] font-semibold text-ink">Free delivery</p>;
  return (
    <p className="text-[0.8125rem] text-subtle">
      {fee === null ? 'Delivery available' : `+${formatJMD(fee)} delivery`}
    </p>
  );
}

/** "Posted 3 days ago", plus a warning when the owner hasn't been around for months. */
function FreshnessLine({ listing }: { listing: ListingSummary }) {
  return (
    <>
      {listing.publishedAt && (
        <p className="text-[0.8125rem] text-subtle">Posted {timeAgo(listing.publishedAt)}</p>
      )}
      {listing.ownerInactiveSince && (
        <p className="text-[0.8125rem] font-semibold text-accent-600">May no longer be available</p>
      )}
    </>
  );
}

const photoProps = (listing: ListingSummary) => ({
  dimmed: listing.availabilityStatus === 'unavailable',
  overlay: (
    <>
      <PhotoLabels
        featured={listing.promotion !== null}
        status={listing.availabilityStatus}
        availableFrom={listing.availableFrom}
      />
      <FavouriteButton listingId={listing.id} title={listing.title} />
    </>
  ),
});

export function ListingCard({ listing }: { listing: ListingSummary }) {
  const price = priceParts(listing.priceCents, listing.pricePeriod);
  const href = `/listings/${listing.slug}`;

  return (
    <div className="group flex w-full flex-col">
      <CardPhotos
        photos={listing.photos}
        href={href}
        title={listing.title}
        {...photoProps(listing)}
      />
      <Link to={href} className="flex flex-1 flex-col pt-2.5">
        <NewLabel listing={listing} />
        <h3
          className="line-clamp-2 text-[0.9375rem] font-semibold leading-snug text-ink group-hover:underline"
          title={listing.title}
        >
          {listing.title}
        </h3>
        <p className="mt-1 text-lg font-bold leading-tight">
          {price.amount} <span className="text-sm font-medium text-subtle">{price.period}</span>
        </p>
        <DeliveryLine listing={listing} />
        <p className="mt-0.5 text-[0.8125rem] text-subtle">{listing.parish.name}</p>
        <FreshnessLine listing={listing} />
      </Link>
    </div>
  );
}

export function ListingGrid({ listings }: { listings: ListingSummary[] }) {
  return (
    <ul className={LISTING_GRID}>
      {listings.map((listing) => (
        <li key={listing.id} className="flex">
          <ListingCard listing={listing} />
        </li>
      ))}
    </ul>
  );
}

export function ListingGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className={LISTING_GRID} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div className="aspect-[4/3] animate-pulse rounded-xl bg-surface" />
          <div className="space-y-2 pt-3">
            <div className="h-5 w-1/2 animate-pulse rounded bg-surface" />
            <div className="h-4 w-4/5 animate-pulse rounded bg-surface" />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** List layout: photo on the left, details on the right. */
export function ListingList({ listings }: { listings: ListingSummary[] }) {
  return (
    <ul className="divide-y divide-line">
      {listings.map((listing) => {
        const price = priceParts(listing.priceCents, listing.pricePeriod);
        return (
          <li key={listing.id}>
            <div className="group flex gap-4 py-4 sm:gap-6">
              <CardPhotos
                photos={listing.photos}
                href={`/listings/${listing.slug}`}
                title={listing.title}
                {...photoProps(listing)}
                className="w-36 shrink-0 sm:w-56"
              />
              <Link to={`/listings/${listing.slug}`} className="min-w-0 flex-1">
                <NewLabel listing={listing} />
                <h3
                  className="line-clamp-2 text-base font-medium group-hover:underline sm:text-lg"
                  title={listing.title}
                >
                  {listing.title}
                </h3>
                <p className="mt-0.5 text-sm text-subtle">{listing.parish.name}</p>
                <p className="mt-2 text-xl font-bold sm:text-2xl">
                  {price.amount}{' '}
                  <span className="text-sm font-normal text-subtle">{price.period}</span>
                </p>
                <DeliveryLine listing={listing} />
                <FreshnessLine listing={listing} />
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
