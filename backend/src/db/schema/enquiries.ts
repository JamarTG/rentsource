import { date, index, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';
import { ENQUIRY_STATUSES, FULFILMENT_OPTIONS } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { listings } from './listings.js';
import { users } from './users.js';

/**
 * A rental request from a signed-in renter to a listing's owner. The renter's contact
 * details and the listing title are copied at the time of the request, so the record
 * still makes sense if either changes later.
 */
export const enquiries = mysqlTable(
  'enquiries',
  {
    id: id(),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    ownerId: ref('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    renterId: ref('renter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    listingTitle: varchar('listing_title', { length: 120 }).notNull(),
    renterName: varchar('renter_name', { length: 120 }).notNull(),
    renterEmail: varchar('renter_email', { length: 254 }).notNull(),
    renterPhone: varchar('renter_phone', { length: 32 }),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }),
    fulfilment: mysqlEnum('fulfilment', FULFILMENT_OPTIONS).notNull(),
    message: text('message').notNull(),
    status: mysqlEnum('status', ENQUIRY_STATUSES).notNull().default('new'),
    ownerSeenAt: utcDatetime('owner_seen_at'),
    /**
     * First time the owner visibly acted on the request: a chat message in its conversation
     * or a status change. Feeds the public response rate and typical reply time.
     */
    ownerRespondedAt: utcDatetime('owner_responded_at'),
    ...timestamps,
  },
  (t) => [
    index('enquiries_owner_idx').on(t.ownerId, t.status, t.createdAt),
    index('enquiries_renter_idx').on(t.renterId, t.createdAt),
    index('enquiries_renter_listing_idx').on(t.renterId, t.listingId, t.createdAt),
    index('enquiries_listing_idx').on(t.listingId),
    index('enquiries_owner_response_idx').on(t.ownerId, t.createdAt, t.ownerRespondedAt),
  ],
);

export type Enquiry = typeof enquiries.$inferSelect;
