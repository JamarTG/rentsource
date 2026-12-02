import { index, mysqlTable, varchar } from 'drizzle-orm/mysql-core';
import { id, ref, timestamps } from './_columns.js';
import { users } from './users.js';

/**
 * A record of staff actions that don't leave a trace anywhere else (removing a Wanted post,
 * changing package prices, ending a promotion early), so the admin overview can show who did
 * what and when. Actions with their own history (listing moderation, bans) aren't repeated here.
 */
export const staffActions = mysqlTable(
  'staff_actions',
  {
    id: id(),
    adminId: ref('admin_id').references(() => users.id, { onDelete: 'set null' }),
    /** Short machine name, e.g. "wanted_removed", "package_updated". */
    action: varchar('action', { length: 40 }).notNull(),
    /** What happened, in words, without the admin's name (added when shown). */
    summary: varchar('summary', { length: 300 }).notNull(),
    /** Where to look in the app, if anywhere. */
    link: varchar('link', { length: 200 }),
    createdAt: timestamps.createdAt,
  },
  (t) => [index('staff_actions_created_idx').on(t.createdAt)],
);
