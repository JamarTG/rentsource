import { index, mysqlEnum, mysqlTable } from 'drizzle-orm/mysql-core';
import { PROMOTION_TYPES } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { listings } from './listings.js';
import { users } from './users.js';

/**
 * Paid placement for a listing over a time window, independent of the listing's own period.
 * A promotion only has an effect while the listing itself is publicly visible.
 */
export const listingPromotions = mysqlTable(
  'listing_promotions',
  {
    id: id(),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    type: mysqlEnum('type', PROMOTION_TYPES).notNull(),
    startsAt: utcDatetime('starts_at').notNull(),
    endsAt: utcDatetime('ends_at').notNull(),
    cancelledAt: utcDatetime('cancelled_at'),
    /** "admin" = granted by staff (e.g. paid by bank transfer); "purchase" = bought online. */
    source: mysqlEnum('source', ['admin', 'purchase']).notNull().default('admin'),
    grantedBy: ref('granted_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index('listing_promotions_listing_idx').on(t.listingId, t.endsAt),
    index('listing_promotions_active_idx').on(t.type, t.endsAt, t.startsAt),
  ],
);

export type ListingPromotionRow = typeof listingPromotions.$inferSelect;
