/** Applies migrations to the test database once before the whole test run. */
export async function setup() {
  await import('./env.js');
  const { runMigrations } = await import('../../src/db/migrate.js');
  const { pool } = await import('../../src/db/client.js');
  try {
    await runMigrations();
  } finally {
    await pool.end();
  }
}
