import { eq } from 'drizzle-orm';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { STALE_OWNER_DAYS } from '@rentsource/shared';
import { db } from '../src/db/client.js';
import { users } from '../src/db/schema/index.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import { remindQuietOwners } from '../src/modules/listings/listings.jobs.js';
import {
  app,
  client,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  sentEmails,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

async function setLastActive(email: string, when: Date) {
  await db.update(users).set({ lastActiveAt: when }).where(eq(users.email, email));
}

describe('listings stay up', () => {
  it("tags a quiet owner's listing and ranks it lower, but keeps it up", async () => {
    const { client: admin } = await registerAdmin();
    const { client: quiet } = await registerVerifiedUser('quiet@example.com', 'Quiet Owner');
    const { client: active } = await registerVerifiedUser('active@example.com', 'Active Owner');
    const old = await createLiveListing(quiet, admin, { title: 'Old generator' });
    const fresh = await createLiveListing(active, admin, { title: 'Fresh generator' });
    await setLastActive('quiet@example.com', daysAgo(STALE_OWNER_DAYS + 30));

    const page = await client().get(`/api/listings/${old.slug}`);
    expect(page.status).toBe(200);
    expect(page.body.listing.ownerInactiveSince).not.toBeNull();
    expect(
      (await client().get(`/api/listings/${fresh.slug}`)).body.listing.ownerInactiveSince,
    ).toBeNull();

    const search = await client().get('/api/listings?sort=newest');
    expect(search.body.items.map((i: { slug: string }) => i.slug)).toEqual([fresh.slug, old.slug]);
  });

  it('records activity when a signed-in person uses the site', async () => {
    const { client: owner } = await registerVerifiedUser();
    await setLastActive('owner@example.com', daysAgo(10));
    await owner.get('/api/auth/me');
    const [row] = await db.select().from(users).where(eq(users.email, 'owner@example.com'));
    expect(Date.now() - row!.lastActiveAt.getTime()).toBeLessThan(60_000);
  });
});

describe('"Still have your items?" email', () => {
  it('goes once to quiet owners, and its one-click link keeps their listings fresh', async () => {
    const { client: admin } = await registerAdmin();
    const { client: owner } = await registerVerifiedUser();
    await createLiveListing(owner, admin);
    await setLastActive('owner@example.com', daysAgo(STALE_OWNER_DAYS - 10));

    expect(await remindQuietOwners()).toBe(1);
    expect(await remindQuietOwners()).toBe(0);
    await processOutbox();
    const email = sentEmails.find(
      (e) => e.to === 'owner@example.com' && e.subject.startsWith('Still have it?'),
    );
    const token = email?.text.match(/keep-listings-up\?token=([A-Za-z0-9_-]{43})/)?.[1];
    expect(token).toBeDefined();

    const keep = await client().post('/api/auth/keep-listings-up', { token });
    expect(keep.status).toBe(204);
    const [row] = await db.select().from(users).where(eq(users.email, 'owner@example.com'));
    expect(Date.now() - row!.lastActiveAt.getTime()).toBeLessThan(60_000);
    expect(row!.staleReminderSentAt).toBeNull();

    expect((await client().post('/api/auth/keep-listings-up', { token })).status).toBe(400);
  });

  it('skips owners who are active or have nothing live', async () => {
    await registerVerifiedUser('nolistings@example.com', 'No Listings');
    await setLastActive('nolistings@example.com', daysAgo(STALE_OWNER_DAYS));
    expect(await remindQuietOwners()).toBe(0);
  });
});

describe('removed listings', () => {
  it('answer "gone" with similar items, not a dead end', async () => {
    const { client: admin } = await registerAdmin();
    const { client: owner } = await registerVerifiedUser();
    const gone = await createLiveListing(owner, admin, { title: 'Rented-out generator' });
    const other = await createLiveListing(owner, admin, { title: 'Spare generator' });
    await owner.post(`/api/my/listings/${gone.id}/pause`);

    const api = await client().get(`/api/listings/${gone.slug}`);
    expect(api.status).toBe(410);
    expect(api.body.error.code).toBe('listing_gone');
    const similar = await client().get(`/api/listings/${gone.slug}/similar`);
    expect(similar.body.items.map((i: { slug: string }) => i.slug)).toEqual([other.slug]);

    const page = await request(app).get(`/listings/${gone.slug}`);
    expect(page.status).toBe(410);
    expect(page.text).toContain('noindex');
    expect(page.text).toContain(`href="/listings/${other.slug}"`);

    expect((await client().get('/api/listings/never-existed-abc123')).status).toBe(404);
  });
});
