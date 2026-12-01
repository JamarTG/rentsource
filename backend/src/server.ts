import { env } from './config/env.js';
import { createApp } from './app.js';
import { pool } from './db/client.js';
import { startJobs } from './jobs/index.js';
import { logger } from './lib/logger.js';
import { ensureEnvAdmin } from './modules/admin/admin-account.js';

await ensureEnvAdmin();

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
});

const tasks = env.RUN_JOBS ? startJobs() : [];

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  for (const task of tasks) await task.stop();
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  // Force exit if open connections don't close in time.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
