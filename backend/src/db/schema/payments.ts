import {
  bigint,
  boolean,
  index,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { ORDER_STATUSES, PACKAGE_KINDS, PAYMENT_STATUSES } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { listings } from './listings.js';
import { users } from './users.js';

export const cents = (name: string) => bigint(name, { mode: 'number', unsigned: true });

export const listingPackages = mysqlTable(
  'listing_packages',
  {
    id: id(),
    kind: mysqlEnum('kind', PACKAGE_KINDS).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    durationDays: int('duration_days').notNull(),
    priceCents: cents('price_cents').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: int('sort_order').notNull().default(0),
    ...timestamps,
  },
  (t) => [index('listing_packages_kind_idx').on(t.kind, t.isActive, t.sortOrder)],
);

export const orders = mysqlTable(
  'orders',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'restrict' }),
    status: mysqlEnum('status', ORDER_STATUSES).notNull().default('pending'),
    totalCents: cents('total_cents').notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('JMD'),
    paidAt: utcDatetime('paid_at'),
    fulfilledAt: utcDatetime('fulfilled_at'),
    ...timestamps,
  },
  (t) => [
    index('orders_user_idx').on(t.userId, t.createdAt),
    index('orders_listing_idx').on(t.listingId, t.status),
  ],
);

export const orderItems = mysqlTable(
  'order_items',
  {
    id: id(),
    orderId: ref('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    packageId: ref('package_id').references(() => listingPackages.id, { onDelete: 'set null' }),
    kind: mysqlEnum('kind', PACKAGE_KINDS).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    durationDays: int('duration_days').notNull(),
    priceCents: cents('price_cents').notNull(),
  },
  (t) => [index('order_items_order_idx').on(t.orderId)],
);

export const payments = mysqlTable(
  'payments',
  {
    id: id(),
    orderId: ref('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'restrict' }),
    provider: varchar('provider', { length: 32 }).notNull(),
    providerReference: varchar('provider_reference', { length: 191 }).notNull(),
    status: mysqlEnum('status', PAYMENT_STATUSES).notNull().default('pending'),
    amountCents: cents('amount_cents').notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('JMD'),
    checkoutUrl: varchar('checkout_url', { length: 2048 }),
    failureReason: varchar('failure_reason', { length: 500 }),
    completedAt: utcDatetime('completed_at'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('payments_provider_ref_uq').on(t.provider, t.providerReference),
    index('payments_order_idx').on(t.orderId),
  ],
);

export const paymentEvents = mysqlTable(
  'payment_events',
  {
    id: id(),
    provider: varchar('provider', { length: 32 }).notNull(),
    providerEventId: varchar('provider_event_id', { length: 191 }).notNull(),
    paymentId: ref('payment_id').references(() => payments.id, { onDelete: 'set null' }),
    type: varchar('type', { length: 64 }).notNull(),
    payload: json('payload').notNull(),
    processedAt: utcDatetime('processed_at'),
    createdAt: timestamps.createdAt,
  },
  (t) => [uniqueIndex('payment_events_provider_event_uq').on(t.provider, t.providerEventId)],
);

export type ListingPackageRow = typeof listingPackages.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
export type PaymentRow = typeof payments.$inferSelect;
