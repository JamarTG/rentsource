/**
 * Runs before any test module is imported, so `config/env.ts` sees the test database.
 * Variables set here take priority over backend/.env.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl) throw new Error('TEST_DATABASE_URL must be set to run the tests.');
// Tests wipe tables, so refuse to touch anything that isn't clearly a test database.
if (!new URL(testUrl).pathname.endsWith('_test')) {
  throw new Error('TEST_DATABASE_URL must point to a database whose name ends in "_test".');
}

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = testUrl;
process.env.APP_URL = 'http://localhost:5173';
process.env.EMAIL_TRANSPORT = 'console';
process.env.RUN_JOBS = 'false';
process.env.GOOGLE_CLIENT_ID = ''; // Google sign-in is tested with a stand-in, never the real one
process.env.LISTING_DAYS = '60';
process.env.PROMOTION_FEATURED_SLOTS = '2';
// Keep test uploads out of the real uploads folder.
process.env.UPLOAD_DIR = join(tmpdir(), 'rentsource-test-uploads');
process.env.PAYMENT_PROVIDER = 'test';
process.env.PAYMENT_TEST_WEBHOOK_SECRET = 'test-webhook-secret-for-vitest';

// Search engine: tests get their own Meilisearch index when TEST_MEILI_URL is set.
// Without it, search runs on MySQL full-text, which the rest of the suite then covers.
if (process.env.TEST_MEILI_URL) {
  process.env.MEILI_URL = process.env.TEST_MEILI_URL;
  process.env.MEILI_INDEX = 'listings_test';
} else {
  delete process.env.MEILI_URL;
}
