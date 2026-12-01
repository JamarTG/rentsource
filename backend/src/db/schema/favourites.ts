import { index, mysqlTable, primaryKey } from 'drizzle-orm/mysql-core';
import { ref, timestamps } from './_columns.js';
import { listings } from './listings.js';
import { users } from './users.js';

export const favourites = mysqlTable(
  'favourites',
  {
    userId: ref('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    listingId: ref('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),
    createdAt: timestamps.createdAt,
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.listingId] }),
    index('favourites_listing_idx').on(t.listingId),
  ],
);
