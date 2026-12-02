import { index, int, mysqlEnum, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { VERIFICATION_STATUSES } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { cents, listingPackages } from './payments.js';
import { users } from './users.js';

/**
 * A business asking to be verified. Staff call to confirm the details, take payment
 * (offline for now) and approve; the badge lasts `durationDays` from approval.
 * Fee and duration are copied from the package at the time, so later price changes
 * don't rewrite history.
 */
export const businessVerifications = mysqlTable(
  'business_verifications',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    packageId: ref('package_id').references(() => listingPackages.id, { onDelete: 'set null' }),
    businessName: varchar('business_name', { length: 120 }).notNull(),
    registrationNumber: varchar('registration_number', { length: 40 }).notNull(),
    phone: varchar('phone', { length: 32 }).notNull(),
    address: varchar('address', { length: 200 }).notNull(),
    website: varchar('website', { length: 200 }),
    status: mysqlEnum('status', VERIFICATION_STATUSES).notNull().default('pending'),
    feeCents: cents('fee_cents').notNull(),
    durationDays: int('duration_days').notNull(),
    /** How they paid, as recorded by the admin who approved (e.g. "Bank transfer, ref 123"). */
    paymentNote: varchar('payment_note', { length: 200 }),
    /** Why it was rejected or revoked; emailed to the business. */
    decisionReason: varchar('decision_reason', { length: 500 }),
    reviewedBy: ref('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: utcDatetime('reviewed_at'),
    verifiedUntil: utcDatetime('verified_until'),
    ...timestamps,
  },
  (t) => [
    index('business_verifications_user_idx').on(t.userId, t.createdAt),
    index('business_verifications_status_idx').on(t.status, t.createdAt),
  ],
);

export type BusinessVerificationRow = typeof businessVerifications.$inferSelect;
