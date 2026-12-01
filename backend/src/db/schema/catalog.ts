import {
  boolean,
  index,
  int,
  mysqlTable,
  uniqueIndex,
  varchar,
  type AnyMySqlColumn,
} from 'drizzle-orm/mysql-core';
import { id, ref, timestamps } from './_columns.js';

export const parishes = mysqlTable(
  'parishes',
  {
    id: id(),
    slug: varchar('slug', { length: 40 }).notNull(),
    name: varchar('name', { length: 40 }).notNull(),
    sortOrder: int('sort_order').notNull().default(0),
  },
  (t) => [uniqueIndex('parishes_slug_uq').on(t.slug)],
);

/** Two-level hierarchy: top-level categories have `parentId = null`, subcategories point to one. */
export const categories = mysqlTable(
  'categories',
  {
    id: id(),
    parentId: ref('parent_id').references((): AnyMySqlColumn => categories.id, {
      onDelete: 'restrict',
    }),
    slug: varchar('slug', { length: 100 }).notNull(),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 255 }),
    sortOrder: int('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('categories_slug_uq').on(t.slug),
    index('categories_parent_idx').on(t.parentId),
  ],
);
