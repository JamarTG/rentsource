import { index, mysqlEnum, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import { REPORT_REASONS } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { listings } from './listings.js';
import { users } from './users.js';

export const listingReports = mysqlTable(
  'listing_reports',
  {
    id: id(),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    reporterId: ref('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: mysqlEnum('reason', REPORT_REASONS).notNull(),
    details: varchar('details', { length: 500 }),
    resolvedAt: utcDatetime('resolved_at'),
    resolvedBy: ref('resolved_by').references(() => users.id, { onDelete: 'set null' }),
    resolution: mysqlEnum('resolution', ['dismissed', 'removed']),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex('listing_reports_listing_reporter_uq').on(t.listingId, t.reporterId),
    index('listing_reports_open_idx').on(t.resolvedAt, t.createdAt),
  ],
);
