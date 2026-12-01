import { bigint, date, index, mysqlEnum, mysqlTable, text, varchar } from 'drizzle-orm/mysql-core';
import { PRICE_PERIODS } from '@rentsource/shared';
import { id, ref, timestamps, utcDatetime } from './_columns.js';
import { categories, parishes } from './catalog.js';
import { users } from './users.js';

export const wantedPosts = mysqlTable(
  'wanted_posts',
  {
    id: id(),
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 120 }).notNull(),
    description: text('description').notNull(),
    categoryId: ref('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    parishId: ref('parish_id')
      .notNull()
      .references(() => parishes.id, { onDelete: 'restrict' }),
    budgetCents: bigint('budget_cents', { mode: 'number', unsigned: true }),
    budgetPeriod: mysqlEnum('budget_period', PRICE_PERIODS),
    neededFrom: date('needed_from', { mode: 'string' }),
    neededUntil: date('needed_until', { mode: 'string' }),
    status: mysqlEnum('status', ['open', 'closed', 'removed']).notNull().default('open'),
    expiresAt: utcDatetime('expires_at').notNull(),
    ...timestamps,
  },
  (t) => [
    index('wanted_posts_status_idx').on(t.status, t.expiresAt, t.createdAt),
    index('wanted_posts_user_idx').on(t.userId, t.status),
    index('wanted_posts_category_idx').on(t.categoryId, t.status),
  ],
);

export type WantedPostRow = typeof wantedPosts.$inferSelect;
