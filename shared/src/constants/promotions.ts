/**
 * Paid placement (eBay-style "Sponsored"):
 * - featured: shown in the Featured strip above browse results that match the visitor's filters.
 * - boost: ranked above regular results in the default sort, still subject to every filter.
 * A promotion only counts while its listing is publicly visible; it never revives a paused,
 * expired, suspended or unapproved listing.
 */
export const PROMOTION_TYPES = ['featured', 'boost'] as const;
export type PromotionType = (typeof PROMOTION_TYPES)[number];

export const PROMOTION_LABELS: Record<PromotionType, string> = {
  featured: 'Featured',
  boost: 'Boosted in search',
};

export const PROMOTION_DESCRIPTIONS: Record<PromotionType, string> = {
  featured: 'Shown in the Featured row above matching search results.',
  boost: 'Ranked above regular results for matching searches.',
};

export const PROMOTION_MAX_DAYS = 90;
/** How many featured items the strip shows at once. */
export const FEATURED_STRIP_SIZE = 8;
