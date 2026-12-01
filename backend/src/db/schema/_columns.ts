import { bigint, datetime } from 'drizzle-orm/mysql-core';
import { sql } from 'drizzle-orm';

/** Auto-increment BIGINT UNSIGNED primary key. */
export const id = () =>
  bigint('id', { mode: 'number', unsigned: true }).autoincrement().primaryKey();

/** BIGINT UNSIGNED column for foreign keys that reference an `id()` column. */
export const ref = (name: string) => bigint(name, { mode: 'number', unsigned: true });

/** DATETIME(3) stored in UTC (the connection time zone is pinned to +00:00). */
export const utcDatetime = (name: string) => datetime(name, { mode: 'date', fsp: 3 });

export const timestamps = {
  createdAt: utcDatetime('created_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`),
  updatedAt: utcDatetime('updated_at')
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)
    .$onUpdate(() => new Date()),
};
