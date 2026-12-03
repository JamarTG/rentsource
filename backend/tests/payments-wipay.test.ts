import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { env } from '../src/config/env.js';
import { db } from '../src/db/client.js';
import { listingPromotions, orders, payments } from '../src/db/schema/index.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  jamaicanPhone,
  prefillFields,
  wipayHash,
} from '../src/modules/payments/providers/wipay.provider.js';
import {
  app,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeAll(() => {
  env.PAYMENT_PROVIDER = 'wipay';
  env.WIPAY_ENVIRONMENT = 'sandbox';
});
afterAll(() => {
  env.PAYMENT_PROVIDER = 'test';
});
beforeEach(seedReferenceData);

const SANDBOX_KEY = '123';
const PRICE_CENTS = 150000;

/** Stands in for WiPay's request endpoint and remembers what we sent it. */
function mockWipay(response: { status?: number; body: unknown }) {
  const calls: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response(JSON.stringify(response.body), {
        status: response.status ?? 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
  return calls;
}
afterEach(() => vi.unstubAllGlobals());

/** An owner with an approved listing waiting for payment, who has started a WiPay checkout. */
async function startCheckout() {
  const { client: owner } = await registerVerifiedUser();
  const { client: admin } = await registerAdmin();
  const month = (
    await admin.post('/api/admin/packages', {
      kind: 'featured',
      name: 'Featured week',
      durationDays: 7,
      priceCents: PRICE_CENTS,
    })
  ).body.package;
  const { id } = await createLiveListing(owner, admin);

  const calls = mockWipay({
    body: { url: 'https://jmsb.wipayfinancial.com/checkout/payment?x=1', message: 'OK' },
  });
  const res = await owner.post(`/api/my/listings/${id}/checkout`, { packageIds: [month.id] });
  expect(res.status).toBe(201);
  const [payment] = await db.select().from(payments).where(eq(payments.orderId, res.body.orderId));
  return { listingId: id, orderId: res.body.orderId as number, res, calls, payment: payment! };
}

const returnFromWipay = (query: Record<string, string>) =>
  request(app).get('/api/payments/wipay/return').query(query);

const orderStatus = async (orderId: number) =>
  (await db.select().from(orders).where(eq(orders.id, orderId)))[0]!.status;

describe('WiPay checkout', () => {
  it('asks the WiPay sandbox for a checkout page and sends the owner there', async () => {
    const { res, calls, payment } = await startCheckout();
    expect(res.body.checkoutUrl).toBe('https://jmsb.wipayfinancial.com/checkout/payment?x=1');
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://jmsb.wipayfinancial.com/plugins/payments/request');
    expect(calls[0]!.body).toMatchObject({
      account_number: 1234567890,
      country_code: 'JM',
      currency: 'JMD',
      environment: 'sandbox',
      method: '3co_simple',
      order_id: payment.providerReference,
      total: '1500.00',
      response_url: 'http://localhost:5173/api/payments/wipay/return',
      email: 'owner@example.com',
      // Prefilled from what we know: the owner's name, and the listing's parish.
      fname: 'Test',
      lname: 'Owner',
      country: 'JM',
      state: 'JM-02',
    });
    // The test owner has no phone number, so none is sent rather than a made-up one.
    expect(calls[0]!.body).not.toHaveProperty('phone');
    expect(payment.providerReference).toMatch(/^rs[0-9a-f]{14}$/);
  });

  it('cancels the order if WiPay refuses the request', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const month = (
      await admin.post('/api/admin/packages', {
        kind: 'featured',
        name: 'Featured week',
        durationDays: 7,
        priceCents: PRICE_CENTS,
      })
    ).body.package;
    const { id } = await createLiveListing(owner, admin);
    mockWipay({ status: 400, body: { message: 'The country code field is required.' } });
    const res = await owner.post(`/api/my/listings/${id}/checkout`, { packageIds: [month.id] });
    expect(res.status).toBe(503);
    const [order] = await db.select().from(orders);
    expect(order!.status).toBe('cancelled');
  });
});

describe('coming back from WiPay', () => {
  it('a success with a valid hash pays for the order and starts the promotion', async () => {
    const { orderId, listingId, payment } = await startCheckout();
    const transactionId = `SB-12-1-${payment.providerReference}-20261203120000`;
    const res = await returnFromWipay({
      status: 'success',
      order_id: payment.providerReference,
      transaction_id: transactionId,
      // WiPay's hash uses the total we asked for, not the customer-facing total it shows.
      total: '1545.00',
      hash: wipayHash(transactionId, PRICE_CENTS, SANDBOX_KEY),
    });
    expect(res.status).toBe(303);
    expect(res.headers.location).toBe(`http://localhost:5173/checkout/orders/${orderId}`);
    expect(await orderStatus(orderId)).toBe('paid');
    const promos = await db
      .select()
      .from(listingPromotions)
      .where(eq(listingPromotions.listingId, listingId));
    expect(promos).toMatchObject([{ type: 'featured', source: 'purchase' }]);
  });

  it('ignores a success whose hash does not match', async () => {
    const { orderId, payment } = await startCheckout();
    const transactionId = `SB-12-1-${payment.providerReference}-20261203120000`;
    const res = await returnFromWipay({
      status: 'success',
      order_id: payment.providerReference,
      transaction_id: transactionId,
      hash: wipayHash(transactionId, 100, SANDBOX_KEY), // signed for J$1, not the real price
    });
    expect(res.status).toBe(303);
    expect(res.headers.location).toBe(`http://localhost:5173/checkout/orders/${orderId}`);
    expect(await orderStatus(orderId)).toBe('pending');
  });

  it('records a declined card as a failed payment', async () => {
    const { orderId, payment } = await startCheckout();
    await returnFromWipay({
      status: 'failed',
      order_id: payment.providerReference,
      transaction_id: `SB-12-1-${payment.providerReference}-20261203120000`,
      message: '[2-R211]: CVN is invalid.',
    });
    expect(await orderStatus(orderId)).toBe('failed');
    const [row] = await db.select().from(payments).where(eq(payments.id, payment.id));
    expect(row!.failureReason).toBe('[2-R211]: CVN is invalid.');
  });

  it('coming back twice (e.g. a page reload) only fulfils the order once', async () => {
    const { orderId, payment } = await startCheckout();
    const transactionId = `SB-12-1-${payment.providerReference}-20261203120000`;
    const query = {
      status: 'success',
      order_id: payment.providerReference,
      transaction_id: transactionId,
      hash: wipayHash(transactionId, PRICE_CENTS, SANDBOX_KEY),
    };
    await returnFromWipay(query);
    const paidAt = (await db.select().from(orders).where(eq(orders.id, orderId)))[0]!.paidAt;
    const again = await returnFromWipay(query);
    expect(again.status).toBe(303);
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
    expect(order!.paidAt).toEqual(paidAt);
  });

  it('sends unknown or malformed responses to the owner’s listings', async () => {
    const res = await returnFromWipay({ status: 'success', order_id: 'rs00000000000000' });
    expect(res.status).toBe(303);
    expect(res.headers.location).toBe('http://localhost:5173/my/listings');
    const bad = await returnFromWipay({ nonsense: 'yes' });
    expect(bad.headers.location).toBe('http://localhost:5173/my/listings');
  });
});

describe('prefilling the WiPay page', () => {
  it('turns Jamaican phone numbers into the international format WiPay wants', () => {
    expect(jamaicanPhone('876-555-0199')).toBe('+18765550199');
    expect(jamaicanPhone('(876) 555 0199')).toBe('+18765550199');
    expect(jamaicanPhone('555-0199')).toBe('+18765550199');
    expect(jamaicanPhone('1 658 555 0199')).toBe('+16585550199');
    expect(jamaicanPhone('+44 20 7946 0958')).toBe('+442079460958');
  });

  it('leaves out anything it can’t read confidently', () => {
    expect(jamaicanPhone(null)).toBeNull();
    expect(jamaicanPhone('call me')).toBeNull();
    expect(jamaicanPhone('212 555 0199')).toBeNull(); // 10 digits, not a Jamaican area code
  });

  it('only sends what the owner gave us', () => {
    expect(prefillFields({ fullName: 'Shaggy', phone: null, parishSlug: null })).toEqual({
      fname: 'Shaggy',
      country: 'JM',
    });
    expect(
      prefillFields({ fullName: 'Mary Ann Brown', phone: '876 555 0199', parishSlug: 'st-ann' }),
    ).toEqual({
      fname: 'Mary Ann',
      lname: 'Brown',
      country: 'JM',
      phone: '+18765550199',
      state: 'JM-06',
    });
  });
});
