import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, jamaicaToday } from '@rentsource/shared';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import {
  client,
  createLiveListing,
  registerAdmin,
  registerUser,
  registerVerifiedUser,
  sentEmails,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

const tomorrow = () => addDays(jamaicaToday(), 1);

function request(overrides: Record<string, unknown> = {}) {
  return {
    startDate: tomorrow(),
    endDate: addDays(tomorrow(), 2),
    fulfilment: 'pickup',
    message: 'Hi, is this available for the weekend?',
    phone: '876-555-0199',
    ...overrides,
  };
}

/** An owner with a live listing, plus a verified renter. */
async function setup() {
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
  const { id, slug } = await createLiveListing(owner, admin);
  // Deliver setup emails (e.g. "listing is live") so each test only sees its own.
  await processOutbox();
  sentEmails.length = 0;
  return { owner, renter, admin, slug, listingId: id };
}

describe('sending a rental request', () => {
  it('requires a signed-in user with a confirmed email', async () => {
    const { slug } = await setup();
    expect((await client().post(`/api/listings/${slug}/enquiries`, request())).status).toBe(401);

    const { client: unverified } = await registerUser('new@example.com', 'New Person');
    const res = await unverified.post(`/api/listings/${slug}/enquiries`, request());
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('email_not_verified');
  });

  it('emails the owner (replies go to the renter) and confirms to the renter', async () => {
    const { renter, slug } = await setup();
    const res = await renter.post(`/api/listings/${slug}/enquiries`, request());
    expect(res.status).toBe(201);

    await processOutbox();
    const toOwner = sentEmails.find((e) => e.to === 'owner@example.com');
    const toRenter = sentEmails.find((e) => e.to === 'renter@example.com');
    expect(toOwner?.subject).toMatch(/New rental request/);
    expect(toOwner?.replyTo).toBe('renter@example.com');
    expect(toOwner?.text).toContain('Hi, is this available for the weekend?');
    expect(toOwner?.text).toContain('876-555-0199');
    expect(toRenter?.subject).toMatch(/Your request was sent/);
  });

  it('accepts just a date and a message', async () => {
    const { renter, slug } = await setup();
    const res = await renter.post(`/api/listings/${slug}/enquiries`, {
      startDate: tomorrow(),
      message: 'Hi, is this available?',
    });
    expect(res.status).toBe(201);
    const sent = (await renter.get('/api/my/enquiries/sent')).body.items;
    expect(sent[0].fulfilment).toBe('pickup');
  });

  it("doesn't allow requests on your own listing", async () => {
    const { owner, slug } = await setup();
    const res = await owner.post(`/api/listings/${slug}/enquiries`, request());
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('own_listing');
  });

  it('only accepts handover options the owner offers', async () => {
    const { renter, slug } = await setup(); // the test listing offers pickup only
    const res = await renter.post(
      `/api/listings/${slug}/enquiries`,
      request({ fulfilment: 'delivery' }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('delivery_unavailable');
  });

  it('rejects past dates and end dates before the start', async () => {
    const { renter, slug } = await setup();
    const past = await renter.post(
      `/api/listings/${slug}/enquiries`,
      request({ startDate: addDays(jamaicaToday(), -1) }),
    );
    expect(past.status).toBe(400);
    expect(past.body.error.fieldErrors.startDate).toBeDefined();

    const backwards = await renter.post(
      `/api/listings/${slug}/enquiries`,
      request({ startDate: addDays(tomorrow(), 3), endDate: tomorrow() }),
    );
    expect(backwards.status).toBe(400);
    expect(backwards.body.error.fieldErrors.endDate).toBeDefined();
  });

  it('blocks a second request for the same item within a day', async () => {
    const { renter, slug } = await setup();
    expect((await renter.post(`/api/listings/${slug}/enquiries`, request())).status).toBe(201);
    const again = await renter.post(`/api/listings/${slug}/enquiries`, request());
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('duplicate_enquiry');
  });

  it("doesn't accept requests for listings that aren't public", async () => {
    const { owner, renter, slug, listingId } = await setup();
    await owner.post(`/api/my/listings/${listingId}/pause`);
    expect((await renter.post(`/api/listings/${slug}/enquiries`, request())).status).toBe(404);
  });
});

describe('managing requests', () => {
  it('owners see received requests with renter details; renters see what they sent', async () => {
    const { owner, renter, slug } = await setup();
    await renter.post(`/api/listings/${slug}/enquiries`, request());

    const received = await owner.get('/api/my/enquiries/received');
    expect(received.body.items).toHaveLength(1);
    expect(received.body.items[0]).toMatchObject({
      status: 'new',
      fulfilment: 'pickup',
      renter: { name: 'Ricky Renter', email: 'renter@example.com', phone: '876-555-0199' },
      listing: { slug, title: 'Honda 6500W Generator' },
    });

    const sent = await renter.get('/api/my/enquiries/sent');
    expect(sent.body.items).toHaveLength(1);
    expect(sent.body.items[0]).toMatchObject({ status: 'new', ownerName: 'Olivia O.' });
    expect(JSON.stringify(sent.body)).not.toContain('owner@example.com');

    expect((await renter.get('/api/my/enquiries/received')).body.items).toHaveLength(0);
  });

  it('counts unseen requests until the owner opens their requests', async () => {
    const { owner, renter, slug } = await setup();
    await renter.post(`/api/listings/${slug}/enquiries`, request());
    expect((await owner.get('/api/my/enquiries/summary')).body.newReceived).toBe(1);
    expect((await renter.post('/api/my/enquiries/received/seen')).status).toBe(204);
    expect((await owner.get('/api/my/enquiries/summary')).body.newReceived).toBe(1);

    expect((await owner.post('/api/my/enquiries/received/seen')).status).toBe(204);
    expect((await owner.get('/api/my/enquiries/summary')).body.newReceived).toBe(0);
  });

  it("doesn't let anyone else change a request", async () => {
    const { owner, renter, slug } = await setup();
    await renter.post(`/api/listings/${slug}/enquiries`, request());
    const [enquiry] = (await owner.get('/api/my/enquiries/received')).body.items;

    // Neither the renter nor an unrelated user can update it, and they can't tell it exists.
    expect(
      (await renter.patch(`/api/my/enquiries/${enquiry.id}`, { status: 'closed' })).status,
    ).toBe(404);
    const { client: stranger } = await registerVerifiedUser('stranger@example.com', 'Some One');
    expect(
      (await stranger.patch(`/api/my/enquiries/${enquiry.id}`, { status: 'closed' })).status,
    ).toBe(404);
  });
});
