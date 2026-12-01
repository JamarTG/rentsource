import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
  registerAdmin,
  registerVerifiedUser,
  sentEmails,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeAll(() => {
  env.FREE_LISTING_DAYS = 0;
});
beforeEach(seedReferenceData);

const DAY_MS = 24 * 60 * 60 * 1000;

async function setup() {
  const { client: owner } = await registerVerifiedUser();
  const { client: admin } = await registerAdmin();
  const pkg = async (body: object) => (await admin.post('/api/admin/packages', body)).body.package;
  const month = await pkg({
    kind: 'listing',
    name: '30 days',
    durationDays: 30,
    priceCents: 150000,
  });
  const week = await pkg({
    kind: 'featured',
    name: 'Featured week',
    durationDays: 7,
    priceCents: 200000,
  });
  const { id, slug } = await createLiveListing(owner, admin);
  return { owner, admin, month, week, id, slug };
}

const listingRow = async (id: number) =>
  (await db.select().from(listings).where(eq(listings.id, id)))[0]!;

const referenceFrom = (checkoutUrl: string) => checkoutUrl.split('/').at(-1)!;

const sendWebhook = (body: Buffer, headers: Record<string, string>) =>
  request(app)
    .post('/api/payments/webhooks/test')
    .set(headers)
    .set('Content-Type', 'application/json')
    .send(body.toString('utf8'));

describe('paying for a listing', () => {
  it('approved listings wait for payment and the owner must choose a listing period', async () => {
    const { owner, week, id } = await setup();
    expect((await listingRow(id)).status).toBe('pending_payment');
    const res = await owner.post(`/api/my/listings/${id}/checkout`, { packageIds: [week.id] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('listing_period_required');
  });

  it('a successful payment activates the listing on the backend only', async () => {
    const { owner, month, id, slug } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id],
    });
    expect(checkout.status).toBe(201);
    expect(checkout.body.checkoutUrl).toContain('/checkout/test/');

    const order = await owner.get(`/api/my/orders/${checkout.body.orderId}`);
    expect(order.body.order).toMatchObject({ status: 'pending', totalCents: 150000 });
    expect((await listingRow(id)).status).toBe('pending_payment');
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(404);

    const reference = referenceFrom(checkout.body.checkoutUrl);
    const paid = await owner.post(`/api/payments/test/${reference}`, { outcome: 'success' });
    expect(paid.status).toBe(200);

    const listing = await listingRow(id);
    expect(listing.status).toBe('active');
    expect(listing.expiresAt!.getTime() - Date.now()).toBeGreaterThan(29.9 * DAY_MS);
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(200);
    expect((await owner.get(`/api/my/orders/${checkout.body.orderId}`)).body.order.status).toBe(
      'paid',
    );

    await processOutbox();
    expect(sentEmails.at(-1)!.subject).toContain('Payment received');
  });

  it('a declined payment leaves the listing unpublished', async () => {
    const { owner, month, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id],
    });
    await owner.post(`/api/payments/test/${referenceFrom(checkout.body.checkoutUrl)}`, {
      outcome: 'decline',
    });
    expect((await listingRow(id)).status).toBe('pending_payment');
    expect((await owner.get(`/api/my/orders/${checkout.body.orderId}`)).body.order.status).toBe(
      'failed',
    );
  });

  it('rejects webhooks with a bad signature', async () => {
    const { owner, month, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id],
    });
    const { body } = simulateTestWebhook('success', {
      reference: referenceFrom(checkout.body.checkoutUrl),
      amountCents: 150000,
      currency: 'JMD',
    });
    const res = await sendWebhook(body, { [TEST_SIGNATURE_HEADER]: 'f'.repeat(64) });
    expect(res.status).toBe(400);
    expect((await listingRow(id)).status).toBe('pending_payment');
  });

  it('processes a repeated webhook only once', async () => {
    const { owner, month, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id],
    });
    const { body, headers } = simulateTestWebhook('success', {
      reference: referenceFrom(checkout.body.checkoutUrl),
      amountCents: 150000,
      currency: 'JMD',
    });
    expect((await sendWebhook(body, headers)).body.duplicate).toBe(false);
    const expiresAt = (await listingRow(id)).expiresAt!.getTime();
    expect((await sendWebhook(body, headers)).body.duplicate).toBe(true);
    expect((await listingRow(id)).expiresAt!.getTime()).toBe(expiresAt);
  });

  it('refuses a payment whose amount does not match the order', async () => {
    const { owner, month, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id],
    });
    const { body, headers } = simulateTestWebhook('success', {
      reference: referenceFrom(checkout.body.checkoutUrl),
      amountCents: 100,
      currency: 'JMD',
    });
    await sendWebhook(body, headers);
    expect((await listingRow(id)).status).toBe('pending_payment');
    const [payment] = await db.select().from(payments);
    expect(payment!.status).toBe('failed');
  });

  it('renewing extends from the current expiry and promotions are scheduled', async () => {
    const { owner, month, week, id } = await setup();
    const first = await owner.post(`/api/my/listings/${id}/checkout`, { packageIds: [month.id] });
    await owner.post(`/api/payments/test/${referenceFrom(first.body.checkoutUrl)}`, {
      outcome: 'success',
    });
    const firstExpiry = (await listingRow(id)).expiresAt!.getTime();

    const renew = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id, week.id],
    });
    expect(renew.body.checkoutUrl).toBeTruthy();
    await owner.post(`/api/payments/test/${referenceFrom(renew.body.checkoutUrl)}`, {
      outcome: 'success',
    });

    expect((await listingRow(id)).expiresAt!.getTime() - firstExpiry).toBe(30 * DAY_MS);
    const promos = await db
      .select()
      .from(listingPromotions)
      .where(eq(listingPromotions.listingId, id));
    expect(promos).toHaveLength(1);
    expect(promos[0]).toMatchObject({ type: 'featured', source: 'purchase' });
  });

  it("owners can't see or pay for other people's orders", async () => {
    const { owner, month, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id],
    });
    const { client: other } = await registerVerifiedUser('other@example.com', 'Other Person');
    expect((await other.get(`/api/my/orders/${checkout.body.orderId}`)).status).toBe(404);
    const reference = referenceFrom(checkout.body.checkoutUrl);
    expect(
      (await other.post(`/api/payments/test/${reference}`, { outcome: 'success' })).status,
    ).toBe(404);
    expect(
      (await other.post(`/api/my/listings/${id}/checkout`, { packageIds: [month.id] })).status,
    ).toBe(404);
  });

  it('inactive packages cannot be bought', async () => {
    const { owner, admin, month, id } = await setup();
    await admin.patch(`/api/admin/packages/${month.id}`, { isActive: false });
    const res = await owner.post(`/api/my/listings/${id}/checkout`, { packageIds: [month.id] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('package_unavailable');
  });
});

describe('expiry reminders', () => {
  it('emails the owner once when a listing is about to end', async () => {
    const { owner, month, id } = await setup();
    const checkout = await owner.post(`/api/my/listings/${id}/checkout`, {
      packageIds: [month.id],
    });
    await owner.post(`/api/payments/test/${referenceFrom(checkout.body.checkoutUrl)}`, {
      outcome: 'success',
    });
    await db
      .update(listings)
      .set({ expiresAt: new Date(Date.now() + 2 * DAY_MS) })
      .where(eq(listings.id, id));

    expect(await remindExpiringListings()).toBe(1);
    expect(await remindExpiringListings()).toBe(0);
    await processOutbox();
    const reminder = sentEmails.find((e) => e.subject.startsWith('Ending soon'));
    expect(reminder?.text).toContain(`/my/listings/${id}/checkout`);
  });
});
