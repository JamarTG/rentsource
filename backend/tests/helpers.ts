import { eq, sql } from 'drizzle-orm';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { db, pool } from '../src/db/client.js';
import { categories, parishes, users } from '../src/db/schema/index.js';
import { setMailer, type OutgoingEmail } from '../src/lib/email/mailer.js';
import { processOutbox } from '../src/lib/email/outbox.js';

export const ORIGIN = 'http://localhost:5173';
export const app = createApp();

/** Emails "sent" during the current test. */
export const sentEmails: OutgoingEmail[] = [];
setMailer({ send: async (email) => void sentEmails.push(email) });

const TABLES = [
  'staff_actions',
  'business_verifications',
  'favourites',
  'payment_events',
  'payments',
  'order_items',
  'orders',
  'listing_packages',
  'conversation_reports',
  'listing_reports',
  'saved_searches',
  'messages',
  'conversations',
  'wanted_posts',
  'user_moderation_actions',
  'listing_promotions',
  'enquiries',
  'moderation_actions',
  'listing_photos',
  'listings',
  'owner_contact_settings',
  'email_outbox',
  'auth_tokens',
  'sessions',
  'users',
  'categories',
  'parishes',
];

/** Call once per test file: clears data before each test and closes the pool afterwards. */
export function useTestDatabase() {
  beforeEach(async () => {
    sentEmails.length = 0;
    await db.execute(sql`SET FOREIGN_KEY_CHECKS = 0`);
    for (const table of TABLES) await db.execute(sql.raw(`TRUNCATE TABLE \`${table}\``));
    await db.execute(sql`SET FOREIGN_KEY_CHECKS = 1`);
  });
  afterAll(async () => {
    await pool.end();
  });
}

/** A supertest agent that keeps cookies between requests and sends our Origin header. */
export function client() {
  const agent = request.agent(app);
  return {
    get: (url: string) => agent.get(url),
    post: (url: string, body?: object) => agent.post(url).set('Origin', ORIGIN).send(body),
    patch: (url: string, body?: object) => agent.patch(url).set('Origin', ORIGIN).send(body),
    put: (url: string, body?: object) => agent.put(url).set('Origin', ORIGIN).send(body),
    delete: (url: string) => agent.delete(url).set('Origin', ORIGIN),
    upload: (url: string, file: Buffer, filename = 'photo.png') =>
      agent.post(url).set('Origin', ORIGIN).attach('photo', file, filename),
  };
}

/** Delivers queued emails, then returns the token from the link in the most recent one to `to`. */
export async function tokenFromLatestEmail(to: string): Promise<string> {
  await processOutbox();
  const email = sentEmails.filter((e) => e.to === to).at(-1);
  const match = email?.text.match(/token=([A-Za-z0-9_-]{43})/);
  if (!match?.[1]) throw new Error(`No token email found for ${to}`);
  return match[1];
}

export const TEST_PASSWORD = 'correct horse battery';

export async function registerUser(email = 'owner@example.com', fullName = 'Test Owner') {
  const c = client();
  const res = await c.post('/api/auth/register', {
    email,
    fullName,
    password: TEST_PASSWORD,
    acceptTerms: true,
  });
  if (res.status !== 201)
    throw new Error(`Registration failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { client: c, user: res.body.user };
}

/** Registers a user with a confirmed email (needed to create listings). */
export async function registerVerifiedUser(email = 'owner@example.com', fullName = 'Test Owner') {
  const result = await registerUser(email, fullName);
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.email, email));
  return result;
}

export async function registerAdmin(email = 'admin@example.com') {
  const result = await registerVerifiedUser(email, 'Site Admin');
  await db.update(users).set({ role: 'admin' }).where(eq(users.email, email));
  return result;
}

/** A small real PNG image. */
export function testPng(width = 400, height = 300): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 15, g: 118, b: 110 } } })
    .png()
    .toBuffer();
}

export async function categoryId(slug: string): Promise<number> {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, slug));
  if (!row) throw new Error(`No category ${slug}`);
  return row.id;
}

export async function parishId(slug: string): Promise<number> {
  const [row] = await db.select({ id: parishes.id }).from(parishes).where(eq(parishes.slug, slug));
  if (!row) throw new Error(`No parish ${slug}`);
  return row.id;
}

export async function listingInput(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Honda 6500W Generator',
    categoryId: await categoryId('generators'),
    description:
      'Reliable petrol generator, runs a whole house. Fuel not included, collect in Kingston.',
    priceCents: 450000,
    pricePeriod: 'day',
    parishId: await parishId('kingston-st-andrew'),
    pickupAvailable: true,
    deliveryAvailable: false,
    deliveryNotes: null,
    availabilityStatus: 'available',
    conditions: 'Return with a full tank.',
    ...overrides,
  };
}

type Client = ReturnType<typeof client>;

/** Creates a listing with one photo, submits it and has `admin` approve it. Returns its slug and id. */
export async function createLiveListing(
  owner: Client,
  admin: Client,
  overrides: Record<string, unknown> = {},
) {
  const created = await owner.post('/api/my/listings', await listingInput(overrides));
  if (created.status !== 201) throw new Error(`Create failed: ${JSON.stringify(created.body)}`);
  const id: number = created.body.listing.id;
  await owner.upload(`/api/my/listings/${id}/photos`, await testPng());
  const submitted = await owner.post(`/api/my/listings/${id}/submit`);
  // Clean listings go live on submit; flagged ones need `admin` to approve them.
  if (submitted.body.listing?.status === 'pending_review') {
    const approved = await admin.post(`/api/admin/listings/${id}/approve`);
    if (approved.status !== 200)
      throw new Error(`Approve failed: ${JSON.stringify(approved.body)}`);
  } else if (submitted.body.listing?.status !== 'active') {
    throw new Error(`Submit failed: ${JSON.stringify(submitted.body)}`);
  }
  return { id, slug: created.body.listing.slug as string };
}
