import { index, int, mediumtext, mysqlEnum, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { sql } from 'drizzle-orm';
import { id, timestamps, utcDatetime } from './_columns.js';

/**
 * Transactional outbox: emails are written here inside the same DB transaction as the
 * change that caused them, then delivered by a background job with retries.
 */
export const emailOutbox = mysqlTable(
  'email_outbox',
  {
    id: id(),
    toAddress: varchar('to_address', { length: 254 }).notNull(),
    /** Where replies should go, e.g. the renter when an owner replies to a request. */
    replyTo: varchar('reply_to', { length: 254 }),
    template: varchar('template', { length: 50 }).notNull(),
    subject: varchar('subject', { length: 255 }).notNull(),
    html: mediumtext('html').notNull(),
    text: mediumtext('text').notNull(),
    status: mysqlEnum('status', ['pending', 'sending', 'sent', 'failed'])
      .notNull()
      .default('pending'),
    attempts: int('attempts').notNull().default(0),
    lastError: varchar('last_error', { length: 1000 }),
    nextAttemptAt: utcDatetime('next_attempt_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    sentAt: utcDatetime('sent_at'),
    ...timestamps,
  },
  (t) => [index('email_outbox_status_next_idx').on(t.status, t.nextAttemptAt)],
);
