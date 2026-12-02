import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Load backend/.env if present. Variables already set in the environment win.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const booleanString = z
  .enum(['true', 'false', '1', '0'])
  .transform((v) => v === 'true' || v === '1');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    APP_URL: z.url().transform((u) => u.replace(/\/$/, '')),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    DATABASE_URL: z.string().startsWith('mysql://', 'DATABASE_URL must be a mysql:// URL'),
    RUN_JOBS: booleanString.default(true),
    EMAIL_TRANSPORT: z.enum(['console', 'smtp']).default('console'),
    EMAIL_FROM: z.string().min(3),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: booleanString.default(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    /** Where uploaded photos are stored (local disk storage). Relative to backend/. */
    UPLOAD_DIR: z.string().default('uploads'),
    /**
     * TEMPORARY until listing payments exist (Phase 5): when > 0, an approved listing goes
     * live immediately for this many days without payment. 0 = approved listings wait for payment.
     */
    FREE_LISTING_DAYS: z.coerce.number().int().min(0).max(365).default(0),
    ADMIN_EMAIL: z
      .email()
      .transform((e) => e.toLowerCase())
      .optional(),
    ADMIN_PASSWORD: z.string().min(12, 'must be at least 12 characters').max(200).optional(),
    PAYMENT_PROVIDER: z.enum(['test']).optional(),
    PAYMENT_TEST_WEBHOOK_SECRET: z.string().min(16).optional(),
    /** How many listings can be Featured at the same time, so the placement stays valuable. */
    /** Meilisearch for listing search. Unset = MySQL full-text search only. */
    MEILI_URL: z
      .url()
      .transform((u) => u.replace(/\/$/, ''))
      .optional(),
    MEILI_API_KEY: z.string().min(16).optional(),
    MEILI_INDEX: z
      .string()
      .regex(/^[a-z0-9_-]+$/)
      .default('listings'),
    PROMOTION_FEATURED_SLOTS: z.coerce.number().int().min(1).max(500).default(12),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.EMAIL_TRANSPORT !== 'smtp') {
        ctx.addIssue({
          code: 'custom',
          path: ['EMAIL_TRANSPORT'],
          message: 'must be "smtp" in production',
        });
      }
      if (env.PAYMENT_PROVIDER === 'test') {
        ctx.addIssue({
          code: 'custom',
          path: ['PAYMENT_PROVIDER'],
          message: 'the test payment provider can never be used in production',
        });
      }
      if (env.MEILI_URL && !env.MEILI_API_KEY) {
        ctx.addIssue({
          code: 'custom',
          path: ['MEILI_API_KEY'],
          message: 'is required in production when MEILI_URL is set',
        });
      }
      if (!env.APP_URL.startsWith('https://')) {
        ctx.addIssue({
          code: 'custom',
          path: ['APP_URL'],
          message: 'must use https in production',
        });
      }
    }
    if (Boolean(env.ADMIN_EMAIL) !== Boolean(env.ADMIN_PASSWORD)) {
      ctx.addIssue({
        code: 'custom',
        path: [env.ADMIN_EMAIL ? 'ADMIN_PASSWORD' : 'ADMIN_EMAIL'],
        message: 'set both ADMIN_EMAIL and ADMIN_PASSWORD, or neither',
      });
    }
    if (env.PAYMENT_PROVIDER === 'test' && !env.PAYMENT_TEST_WEBHOOK_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['PAYMENT_TEST_WEBHOOK_SECRET'],
        message: 'is required when PAYMENT_PROVIDER=test',
      });
    }
    if (env.EMAIL_TRANSPORT === 'smtp' && !env.SMTP_HOST) {
      ctx.addIssue({
        code: 'custom',
        path: ['SMTP_HOST'],
        message: 'is required when EMAIL_TRANSPORT=smtp',
      });
    }
  });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const problems = parsed.error.issues
    .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
    .join('\n');
  // Logger depends on env, so write directly to stderr here.
  process.stderr.write(`Invalid environment configuration:\n${problems}\n`);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
