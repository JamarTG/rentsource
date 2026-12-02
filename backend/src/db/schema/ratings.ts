import {
  index,
  mysqlEnum,
  mysqlTable,
  tinyint,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { RATING_REPORT_REASONS } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { enquiries } from './enquiries.js';
import { listings } from './listings.js';
import { users } from './users.js';

/**
 * A renter's star rating of an item. Allowed once the renter sent a request, the owner
 * responded and the start date passed; `enquiryId` records which request that was, so staff
 * can trace it. One per renter per item: rating again updates it.
 *
 * Anyone signed in can report a rating (the first report is kept); staff then keep or hide it.
 */
export const ratings = mysqlTable(
  'ratings',
  {
    id: id(),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    renterId: ref('renter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    ownerId: ref('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    enquiryId: ref('enquiry_id').references(() => enquiries.id, { onDelete: 'set null' }),
    stars: tinyint('stars', { unsigned: true }).notNull(),
    comment: varchar('comment', { length: 500 }),
    hiddenAt: utcDatetime('hidden_at'),
    reportReason: mysqlEnum('report_reason', RATING_REPORT_REASONS),
    reportDetails: varchar('report_details', { length: 500 }),
    reportedBy: ref('reported_by').references(() => users.id, { onDelete: 'set null' }),
    reportedAt: utcDatetime('reported_at'),
    /** When staff last decided on it (kept or hidden). A new report after that reopens it. */
    reviewedAt: utcDatetime('reviewed_at'),
    reviewedBy: ref('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('ratings_listing_renter_uq').on(t.listingId, t.renterId),
    index('ratings_listing_idx').on(t.listingId, t.hiddenAt, t.createdAt),
    index('ratings_owner_idx').on(t.ownerId, t.createdAt),
    index('ratings_renter_idx').on(t.renterId, t.createdAt),
    index('ratings_reported_idx').on(t.reportedAt),
  ],
);

export type RatingRow = typeof ratings.$inferSelect;
