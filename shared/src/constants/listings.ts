export const PRICE_PERIODS = ['hour', 'day', 'weekend', 'week', 'month', 'event'] as const;
export type PricePeriod = (typeof PRICE_PERIODS)[number];

export const PRICE_PERIOD_LABELS: Record<PricePeriod, string> = {
  hour: 'per hour',
  day: 'per day',
  weekend: 'per weekend',
  week: 'per week',
  month: 'per month',
  event: 'per event',
};

/**
 * What the owner says about availability. We never claim an item is available beyond
 * what the owner has stated; the UI also shows when this was last updated.
 */
export const AVAILABILITY_STATUSES = ['available', 'check_with_owner', 'unavailable'] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  available: 'Available',
  check_with_owner: 'Ask owner about dates',
  unavailable: 'Currently unavailable',
};

/**
 * Listing lifecycle:
 *   draft → pending_review → (admin approves) → pending_payment → (paid) → active → expired
 *                          ↘ rejected (owner edits and resubmits)
 *   active ⇄ paused (owner) · any live state → suspended (admin)
 */
export const LISTING_STATUSES = [
  'draft',
  'pending_review',
  'pending_payment',
  'active',
  'paused',
  'expired',
  'rejected',
  'suspended',
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
  draft: 'Draft',
  pending_review: 'In review',
  pending_payment: 'Ready to publish',
  active: 'Live',
  paused: 'Paused',
  expired: 'Expired',
  rejected: 'Changes needed',
  suspended: 'Suspended',
};

export const DESCRIPTION_MIN_LENGTH = 10;
export const DESCRIPTION_MAX_LENGTH = 5000;

export const MAX_LISTING_PHOTOS = 10;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB before processing
export const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** J$100,000,000: guards against typos like an extra few zeros. */
export const MAX_PRICE_CENTS = 100_000_000_00;

export const SEARCH_PAGE_SIZE = 24;
export const SEARCH_SORTS = ['relevance', 'newest', 'price_asc', 'price_desc'] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

export const PICKUP_LABEL = 'Pick up / meet up';

export function deliveryLabel(feeCents: number | null): string {
  if (feeCents === 0) return 'Free delivery';
  if (feeCents === null) return 'Delivery available';
  const dollars = feeCents / 100;
  return `Delivery J$${dollars.toLocaleString('en-JM', { maximumFractionDigits: 2 })}`;
}

export const NEW_LISTING_DAYS = 3;

/**
 * Listings have no end date. When an owner hasn't used the site for this long, their listings
 * show "May no longer be available" and rank lower, but stay up (and on Google).
 */
export const STALE_OWNER_DAYS = 180;
/** The "Still have your items?" email goes out this many days before that tag appears. */
export const STALE_REMINDER_DAYS = 14;
