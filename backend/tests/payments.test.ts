import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { env } from '../src/config/env.js';
import { db } from '../src/db/client.js';
import { listingPromotions, listings, payments } from '../src/db/schema/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import { remindExpiringListings } from '../src/modules/listings/listings.jobs.js';
import {
  simulateTestWebhook,
  TEST_SIGNATURE_HEADER,
} from '../src/modules/payments/providers/test.provider.js';
import {
  app,
  client,
  createLiveListing,
  listingInput,
  registerAdmin,
  registerVerifiedUser,
  sentEmails,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

const DAY_MS = 24 * 60 * 60 * 1000;
const PRICE = 200000;

/** An owner with a live (free) listing, and a Featured package for sale. */
async function setup() {
  const { client: owner } = await registerVerifiedUser();
  const { client: admin } = await registerAdmin();
  const week = (
    await admin.post('/api/admin/packages', {
      kind: 'featured',
      name: 'Featured week',
      durationDays: 7,
      priceCents: PRICE,
    })
  ).body.package;
  const { id, slug } = await createLiveListing(owner, admin);
  return { owner, admin, week, id, slug };
}

const listingRow = async (id: number) =>
  (await db.select().from(listings).where(eq(listings.id, id)))[0]!;

const promotionsOf = (id: number) =>
  db.select().from(listingPromotions).where(eq(listingPromotions.listingId, id));

const referenceFrom = (checkoutUrl: string) => checkoutUrl.split('/').at(-1)!;

const sendWebhook = (body: Buffer, headers: Record<string, string>) =>
  request(app)
    .post('/api/payments/webhooks/test')
    .set(headers)
    .set('Content-Type', 'application/json')
    .send(body.toString('utf8'));

describe('listings are free', () => {
  it('an approved listing goes live straight away, for LISTING_DAYS', async () => {
    const { id, slug } = await setup();
    const listing = await listingRow(id);
    expect(listing.status).toBe('active');
    expect(listing.expiresAt!.getTime() - Date.now()).toBeGreaterThan(
      (env.LISTING_DAYS - 0.1) * DAY_MS,
    );
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(200);
  });

  it('an expired listing renews for free with one click', async () => {
    const { owner, id, slug } = await setup();
    await db
      .update(listings)
      .set({ status: 'expired', expiresAt: new Date(Date.now() - DAY_MS) })
      .where(eq(listings.id, id));
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(404);

    const res = await owner.post(`/api/my/listings/${id}/renew`);
    expect(res.status).toBe(200);
    const listing = await listingRow(id);
    expect(listing.status).toBe('active');
    expect(listing.expiresAt!.getTime() - Date.now()).toBeGreaterThan(
      (env.LISTING_DAYS - 0.1) * DAY_MS,
    );
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(200);
  });

  it("only the owner can renew, and drafts can't be renewed", async () => {
    const { id } = await setup();
    const { client: other } = await registerVerifiedUser('other@example.com', 'Other Person');
    expect((await other.post(`/api/my/listings/${id}/renew`)).status).toBe(404);

    const { client: owner2 } = await registerVerifiedUser('o2@example.com', 'Owner Two');
    const draft = await owner2.post('/api/my/listings', await listingInput());
    const res = await owner2.post(`/api/my/listings/${draft.body.listing.id}/renew`);
    expect(res.status).toBe(409);
  });

  it('listing periods can no longer be created as packages', async () => {
    const { admin } = await setup();
    const res = await admin.post('/api/admin/packages', {
      kind: 'listing',
      name: '30 days',
      durationDays: 30,
      priceCents: 150000,
    });
    expect(res.status).toBe(400);
  });

  it('tells the site whether online payments are on', async () => {
    expect((await client().get('/api/payments/status')).body).toEqual({ enabled: true });
    env.PAYMENT_PROVIDER = undefined;
    try {
      expect((await client().get('/api/payments/status')).body).toEqual({ enabled: false });
    } finally {
      env.PAYMENT_PROVIDER = 'test';
    }
  });
});

describe('paying for a promotion', () => {
  it('a successful payment starts the promotion', async () => {
    const { owner, week, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [week.id],
    });
    expect(checkout.status).toBe(201);
    expect(checkout.body.checkoutUrl).toContain('/checkout/test/');
    const order = await owner.get(`/api/my/orders/${checkout.body.orderId}`);
    expect(order.body.order).toMatchObject({ status: 'pending', totalCents: PRICE });
    expect(await promotionsOf(id)).toHaveLength(0);

    const reference = referenceFrom(checkout.body.checkoutUrl);
    const paid = await owner.post(`/api/payments/test/${reference}`, { outcome: 'success' });
    expect(paid.status).toBe(200);

    const promos = await promotionsOf(id);
    expect(promos).toHaveLength(1);
    expect(promos[0]).toMatchObject({ type: 'featured', source: 'purchase' });
    expect((await owner.get(`/api/my/orders/${checkout.body.orderId}`)).body.order.status).toBe(
      'paid',
    );
    await processOutbox();
    expect(sentEmails.at(-1)!.subject).toContain('Payment received');
  });

  it('a declined payment starts nothing', async () => {
    const { owner, week, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [week.id],
    });
    await owner.post(`/api/payments/test/${referenceFrom(checkout.body.checkoutUrl)}`, {
      outcome: 'decline',
    });
    expect(await promotionsOf(id)).toHaveLength(0);
    expect((await owner.get(`/api/my/orders/${checkout.body.orderId}`)).body.order.status).toBe(
      'failed',
    );
  });

  it('promotions can only be bought for listings that are up', async () => {
    const { owner, week, id } = await setup();
    await db.update(listings).set({ status: 'expired' }).where(eq(listings.id, id));
    const res = await owner.post(`/api/my/listings/${id}/checkout`, { packageIds: [week.id] });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('invalid_status');
  });

  it('rejects webhooks with a bad signature', async () => {
    const { owner, week, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [week.id],
    });
    const { body } = simulateTestWebhook('success', {
      reference: referenceFrom(checkout.body.checkoutUrl),
      amountCents: PRICE,
      currency: 'JMD',
    });
    const res = await sendWebhook(body, { [TEST_SIGNATURE_HEADER]: 'f'.repeat(64) });
    expect(res.status).toBe(400);
    expect(await promotionsOf(id)).toHaveLength(0);
  });

  it('processes a repeated webhook only once', async () => {
    const { owner, week, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [week.id],
    });
    const { body, headers } = simulateTestWebhook('success', {
      reference: referenceFrom(checkout.body.checkoutUrl),
      amountCents: PRICE,
      currency: 'JMD',
    });
    expect((await sendWebhook(body, headers)).body.duplicate).toBe(false);
    expect((await sendWebhook(body, headers)).body.duplicate).toBe(true);
    expect(await promotionsOf(id)).toHaveLength(1);
  });

  it('refuses a payment whose amount does not match the order', async () => {
    const { owner, week, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [week.id],
    });
    const { body, headers } = simulateTestWebhook('success', {
      reference: referenceFrom(checkout.body.checkoutUrl),
      amountCents: 100,
      currency: 'JMD',
    });
    await sendWebhook(body, headers);
    expect(await promotionsOf(id)).toHaveLength(0);
    const [payment] = await db.select().from(payments);
    expect(payment!.status).toBe('failed');
  });

  it("owners can't see or pay for other people's orders", async () => {
    const { owner, week, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [week.id],
    });
    const { client: other } = await registerVerifiedUser('other@example.com', 'Other Person');
    expect((await other.get(`/api/my/orders/${checkout.body.orderId}`)).status).toBe(404);
    const reference = referenceFrom(checkout.body.checkoutUrl);
    expect(
      (await other.post(`/api/payments/test/${reference}`, { outcome: 'success' })).status,
    ).toBe(404);
    expect(
      (await other.post(`/api/my/listings/${id}/checkout`, { packageIds: [week.id] })).status,
    ).toBe(404);
  });

  it('inactive packages cannot be bought', async () => {
    const { owner, admin, week, id } = await setup();
    await admin.patch(`/api/admin/packages/${week.id}`, { isActive: false });
    const res = await owner.post(`/api/my/listings/${id}/checkout`, { packageIds: [week.id] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('package_unavailable');
  });
});

describe('expiry reminders', () => {
  it('emails the owner once when a listing is about to end, with a free renew link', async () => {
    const { id } = await setup();
    await db
      .update(listings)
      .set({ expiresAt: new Date(Date.now() + 2 * DAY_MS) })
      .where(eq(listings.id, id));

    expect(await remindExpiringListings()).toBe(1);
    expect(await remindExpiringListings()).toBe(0);
    await processOutbox();
    const reminder = sentEmails.find((e) => e.subject.startsWith('Ending soon'));
    expect(reminder?.text).toContain(`/my/listings/${id}`);
    expect(reminder?.text).not.toContain('/checkout');
    expect(reminder?.text).toContain('free');
  });
});
