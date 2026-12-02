import { index, json, mysqlEnum, mysqlTable, uniqueIndex, varchar } from 'drizzle-orm/mysql-core';
import {
  CONVERSATION_REPORT_REASONS,
  REPORT_REASONS,
  type ReportedMessage,
} from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { listings } from './listings.js';
import { conversations } from './messages.js';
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

/**
 * Someone in a chat reporting the other person. The latest messages are copied into
 * `transcript` so staff can still review them if the chat or an account is deleted later.
 */
export const conversationReports = mysqlTable(
  'conversation_reports',
  {
    id: id(),
    conversationId: ref('conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    reporterId: ref('reporter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reportedUserId: ref('reported_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    reason: mysqlEnum('reason', CONVERSATION_REPORT_REASONS).notNull(),
    details: varchar('details', { length: 500 }),
    subject: varchar('subject', { length: 160 }),
    transcript: json('transcript').$type<ReportedMessage[]>().notNull(),
    resolvedAt: utcDatetime('resolved_at'),
    resolvedBy: ref('resolved_by').references(() => users.id, { onDelete: 'set null' }),
    resolution: mysqlEnum('resolution', ['dismissed', 'actioned']),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    index('conversation_reports_open_idx').on(t.resolvedAt, t.createdAt),
    index('conversation_reports_conversation_idx').on(t.conversationId, t.reporterId),
    index('conversation_reports_reported_idx').on(t.reportedUserId),
  ],
);

export type ConversationReportRow = typeof conversationReports.$inferSelect;
