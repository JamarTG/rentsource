import {
  bigint,
  boolean,
  date,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { sql } from 'drizzle-orm';
import {
  AVAILABILITY_STATUSES,
  LISTING_STATUSES,
  PRICE_PERIODS,
  type AutoFlag,
} from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { users } from './users.js';
import { categories, parishes } from './catalog.js';

/**
 * A rentable item. Full-text indexes on (title) and (title, description) are created in
 * a hand-written migration because drizzle-kit can't express FULLTEXT for MySQL.
 */
export const listings = mysqlTable(
  'listings',
  {
    id: id(),
    ownerId: ref('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    categoryId: ref('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    parishId: ref('parish_id')
      .notNull()
      .references(() => parishes.id, { onDelete: 'restrict' }),
    slug: varchar('slug', { length: 160 }).notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    description: text('description').notNull(),
    priceCents: bigint('price_cents', { mode: 'number', unsigned: true }).notNull(),
    pricePeriod: mysqlEnum('price_period', PRICE_PERIODS).notNull(),
    area: varchar('area', { length: 80 }),
    pickupAvailable: boolean('pickup_available').notNull().default(true),
    deliveryAvailable: boolean('delivery_available').notNull().default(false),
    deliveryNotes: varchar('delivery_notes', { length: 500 }),
    deliveryFeeCents: bigint('delivery_fee_cents', { mode: 'number', unsigned: true }),
    availabilityStatus: mysqlEnum('availability_status', AVAILABILITY_STATUSES)
      .notNull()
      .default('check_with_owner'),
    availabilityUpdatedAt: utcDatetime('availability_updated_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    /** Optional, with "Currently unavailable": the day it's free again (calendar date). */
    availableFrom: date('available_from', { mode: 'string' }),
    conditions: text('conditions'),
    status: mysqlEnum('status', LISTING_STATUSES).notNull().default('draft'),
    moderationReason: varchar('moderation_reason', { length: 500 }),
    /** What the automatic check found when it was submitted or edited; null when clean. */
    autoFlags: json('auto_flags').$type<AutoFlag[]>(),
    submittedAt: utcDatetime('submitted_at'),
    approvedAt: utcDatetime('approved_at'),
    activatedAt: utcDatetime('activated_at'),
    expiresAt: utcDatetime('expires_at'),
    expiryReminderSentAt: utcDatetime('expiry_reminder_sent_at'),
    reportHiddenAt: utcDatetime('report_hidden_at'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('listings_slug_uq').on(t.slug),
    index('listings_owner_idx').on(t.ownerId, t.status),
    index('listings_status_expires_idx').on(t.status, t.expiresAt),
    index('listings_status_activated_idx').on(t.status, t.activatedAt),
    index('listings_status_price_idx').on(t.status, t.priceCents),
    index('listings_category_status_idx').on(t.categoryId, t.status),
    index('listings_parish_status_idx').on(t.parishId, t.status),
  ],
);

/** Processed photos. `storageKey` locates both the full-size image and its thumbnail. */
export const listingPhotos = mysqlTable(
  'listing_photos',
  {
    id: id(),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    storageKey: varchar('storage_key', { length: 100 }).notNull(),
    width: int('width', { unsigned: true }).notNull(),
    height: int('height', { unsigned: true }).notNull(),
    sortOrder: int('sort_order').notNull().default(0),
    createdAt: timestamps.createdAt,
  },
  (t) => [index('listing_photos_listing_idx').on(t.listingId, t.sortOrder)],
);

/** Audit trail of every admin decision on a listing. */
export const moderationActions = mysqlTable(
  'moderation_actions',
  {
    id: id(),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    adminId: ref('admin_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    action: mysqlEnum('action', ['approve', 'reject', 'suspend', 'reinstate']).notNull(),
    reason: varchar('reason', { length: 500 }),
    createdAt: timestamps.createdAt,
  },
  (t) => [index('moderation_actions_listing_idx').on(t.listingId)],
);

export type Listing = typeof listings.$inferSelect;
export type ListingPhotoRow = typeof listingPhotos.$inferSelect;
