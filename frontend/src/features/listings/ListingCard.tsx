import { Link } from 'react-router';
import type { ListingSummary } from '@rentsource/shared';
import { locationLabel, priceParts } from './format';
import { Badge } from '@/components/ui/Badge';
import { SparkleIcon, TruckIcon } from '@/components/ui/icons';
import { CardPhotos } from './CardPhotos';
import { AvailabilityBadge } from './AvailabilityBadge';

export const LISTING_GRID =
  'grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-[repeat(auto-fill,minmax(15.5rem,1fr))]';

const NEW_LISTING_DAYS = 3;

/** Published in the last few days: shown with a "New listing" tag, as on eBay. */
function isNewListing(listing: ListingSummary): boolean {
  if (!listing.publishedAt) return false;
  return Date.now() - Date.parse(listing.publishedAt) < NEW_LISTING_DAYS * 86_400_000;
}

function CardTags({ listing, className = '' }: { listing: ListingSummary; className?: string }) {
  const promoted = listing.promotion !== null;
  const isNew = isNewListing(listing);
  if (!promoted && !isNew && !listing.deliveryAvailable) return null;
  return (
    <span className={`flex flex-wrap gap-1.5 ${className}`}>
      {promoted && (
        <Badge tone="promoted" icon={<SparkleIcon className="size-3" />}>
          Promoted
        </Badge>
      )}
      {isNew && <Badge tone="new">New</Badge>}
      {listing.deliveryAvailable && (
        <Badge tone="feature" icon={<TruckIcon className="size-3.5" />}>
          {listing.deliveryFeeCents === 0 ? 'Free delivery' : 'Delivery'}
        </Badge>
      )}
    </span>
  );
}

export function ListingCard({ listing }: { listing: ListingSummary }) {
  const price = priceParts(listing.priceCents, listing.pricePeriod);
  const href = `/listings/${listing.slug}`;

  return (
    <div className="group flex w-full flex-col">
      <CardPhotos
        photos={listing.photos}
        href={href}
        title={listing.title}
        highlight={listing.promotion !== null}
        overlay={<AvailabilityBadge status={listing.availabilityStatus} />}
      />
      <Link to={href} className="flex flex-1 flex-col pt-2.5">
        <CardTags listing={listing} className="mb-1" />
        <h3 className="line-clamp-2 text-[0.9375rem] leading-snug text-ink group-hover:underline">
          {listing.title}
        </h3>
        <p className="mt-1 text-lg font-bold leading-tight">
          {price.amount} <span className="text-sm font-medium text-subtle">{price.period}</span>
        </p>
        <p className="mt-0.5 text-[0.8125rem] text-subtle">
          {locationLabel(listing.area, listing.parish.name)}
        </p>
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
                highlight={listing.promotion !== null}
                overlay={<AvailabilityBadge status={listing.availabilityStatus} />}
                className="w-36 shrink-0 sm:w-56"
              />
              <Link to={`/listings/${listing.slug}`} className="min-w-0 flex-1">
                <CardTags listing={listing} className="mb-1.5" />
                <h3 className="line-clamp-2 text-base font-medium group-hover:underline sm:text-lg">
                  {listing.title}
                </h3>
                <p className="mt-0.5 text-sm text-subtle">
                  {locationLabel(listing.area, listing.parish.name)}
                </p>
                <p className="mt-2 text-xl font-bold sm:text-2xl">
                  {price.amount}{' '}
                  <span className="text-sm font-normal text-subtle">{price.period}</span>
                </p>
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
