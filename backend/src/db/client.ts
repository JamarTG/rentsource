import mysql from 'mysql2/promise';
import { drizzle } from 'drizzle-orm/mysql2';
import { env } from '../config/env.js';
import * as schema from './schema/index.js';

export const pool = mysql.createPool({
  uri: env.DATABASE_URL,
  connectionLimit: 10,
  // Store and read all DATETIME values as UTC.
  timezone: 'Z',
  dateStrings: false,
  supportBigNumbers: true,
  bigNumberStrings: false,
});

// Make server-side defaults such as CURRENT_TIMESTAMP use UTC too.
pool.pool.on('connection', (connection) => {
  connection.query("SET time_zone = '+00:00'");
});

export const db = drizzle(pool, { schema, mode: 'default' });

export type Database = typeof db;
/** A database handle that may be a transaction, for functions that work either way. */
export type DbOrTx = Database | Parameters<Parameters<Database['transaction']>[0]>[0];

/** True when `error` is a MySQL duplicate-key violation (also when wrapped by Drizzle). */
export function isDuplicateKeyError(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === 'ER_DUP_ENTRY' || e?.cause?.code === 'ER_DUP_ENTRY';
}
