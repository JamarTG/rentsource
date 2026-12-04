import {
  boolean,
  char,
  index,
  mysqlEnum,
  mysqlTable,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import { sql } from 'drizzle-orm';
import { id, ref, timestamps, utcDatetime } from './_columns.js';

export const users = mysqlTable(
  'users',
  {
    id: id(),
    email: varchar('email', { length: 254 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    /**
     * False for accounts made with Google: the stored hash is random and unusable until they
     * set a password through the reset-password email.
     */
    hasPassword: boolean('has_password').notNull().default(true),
    /** Google's id for the person, once they've signed in with Google. */
    googleSub: varchar('google_sub', { length: 255 }),
    fullName: varchar('full_name', { length: 120 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    role: mysqlEnum('role', ['user', 'admin']).notNull().default('user'),
    status: mysqlEnum('status', ['active', 'suspended', 'deleted']).notNull().default('active'),
    emailVerifiedAt: utcDatetime('email_verified_at'),
    /** Last saved-search alert email: at most one a day, covering all their searches. */
    searchAlertEmailedAt: utcDatetime('search_alert_emailed_at'),
    suspendedAt: utcDatetime('suspended_at'),
    suspensionReason: varchar('suspension_reason', { length: 500 }),
    /** When they ticked "I agree" to the terms and privacy policy at sign-up. */
    termsAcceptedAt: utcDatetime('terms_accepted_at'),
    /**
     * Last time they used the site while signed in (updated at most hourly). Owners quiet for
     * STALE_OWNER_DAYS get a "May no longer be available" tag on their listings.
     */
    lastActiveAt: utcDatetime('last_active_at')
      .notNull()
      .default(sql`CURRENT_TIMESTAMP(3)`),
    /** When we last sent the "Still have your items?" email; cleared again once they're active. */
    staleReminderSentAt: utcDatetime('stale_reminder_sent_at'),
    /** Set when the owner deleted their account and its personal details were erased. */
    deletedAt: utcDatetime('deleted_at'),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('users_email_uq').on(t.email),
    uniqueIndex('users_google_sub_uq').on(t.googleSub),
  ],
);

export const userModerationActions = mysqlTable(
  'user_moderation_actions',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    adminId: ref('admin_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    action: mysqlEnum('action', ['ban', 'unban', 'verify_email']).notNull(),
    reason: varchar('reason', { length: 500 }),
    createdAt: timestamps.createdAt,
  },
  (t) => [index('user_moderation_actions_user_idx').on(t.userId, t.createdAt)],
);

/** Server-side sessions. `id` is the SHA-256 of the cookie token, so a DB leak can't be replayed. */
export const sessions = mysqlTable(
  'sessions',
  {
    id: char('id', { length: 64 }).primaryKey(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: utcDatetime('expires_at').notNull(),
    ipAddress: varchar('ip_address', { length: 45 }),
    userAgent: varchar('user_agent', { length: 255 }),
    createdAt: timestamps.createdAt,
  },
  (t) => [index('sessions_user_idx').on(t.userId), index('sessions_expires_idx').on(t.expiresAt)],
);

/** Single-use tokens for email verification and password reset. Only the hash is stored. */
export const authTokens = mysqlTable(
  'auth_tokens',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: mysqlEnum('type', ['verify_email', 'reset_password', 'keep_active']).notNull(),
    tokenHash: char('token_hash', { length: 64 }).notNull(),
    expiresAt: utcDatetime('expires_at').notNull(),
    usedAt: utcDatetime('used_at'),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    uniqueIndex('auth_tokens_hash_uq').on(t.tokenHash),
    index('auth_tokens_user_type_idx').on(t.userId, t.type),
  ],
);

export type User = typeof users.$inferSelect;
