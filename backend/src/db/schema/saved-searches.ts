import { boolean, index, json, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import type { SavedSearchQuery } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { users } from './users.js';

export const savedSearches = mysqlTable(
  'saved_searches',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    queryKey: varchar('query_key', { length: 500 }).notNull(),
    query: json('query').$type<SavedSearchQuery>().notNull(),
    emailAlerts: boolean('email_alerts').notNull().default(true),
    lastAlertedAt: utcDatetime('last_alerted_at').notNull(),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index('saved_searches_user_idx').on(t.userId, t.queryKey),
    index('saved_searches_alert_idx').on(t.emailAlerts, t.lastAlertedAt),
  ],
);

export type SavedSearchRow = typeof savedSearches.$inferSelect;
