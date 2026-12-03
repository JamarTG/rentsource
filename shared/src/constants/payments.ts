/**
 * Every kind the database knows. `listing` (a paid listing period) is no longer sold, because
 * listing is free; it stays so old orders still read correctly.
 */
export const PACKAGE_KINDS = ['listing', 'featured', 'boost', 'verification'] as const;
/** Kinds staff can create and sell today. */
export const SELLABLE_PACKAGE_KINDS = ['featured', 'boost', 'verification'] as const;
/** Kinds bought for a listing at checkout: optional promotions. */
export const LISTING_PACKAGE_KINDS = ['featured', 'boost'] as const;
export type PackageKind = (typeof PACKAGE_KINDS)[number];

export const PACKAGE_KIND_LABELS: Record<PackageKind, string> = {
  listing: 'Listing period',
  featured: 'Featured',
  boost: 'Boosted in search',
  verification: 'Business verification',
};

export const ORDER_STATUSES = ['pending', 'paid', 'failed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ['pending', 'succeeded', 'failed', 'cancelled'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PACKAGE_MAX_DAYS = 365;
export const PACKAGE_MAX_PRICE_CENTS = 100_000_000;
export const EXPIRY_REMINDER_DAYS = 3;
