import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import {
  client,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  sentEmails,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

const application = {
  businessName: 'Kingston Tent Rentals Ltd',
  registrationNumber: '123-456-789',
  phone: '876-555-1234',
  address: '12 Hope Road, Kingston 10',
  website: 'https://kingstontents.example',
};

async function setup() {
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const listing = await createLiveListing(owner, admin);
  const created = await admin.post('/api/admin/packages', {
    kind: 'verification',
    name: 'Verified business (1 year)',
    durationDays: 365,
    priceCents: 1_500_000,
  });
  expect(created.status).toBe(201);
  await processOutbox();
  sentEmails.length = 0;
  return { owner, admin, listing, packageId: created.body.package.id as number };
}

const pendingId = async (admin: ReturnType<typeof client>) =>
  (await admin.get('/api/admin/verifications')).body.items[0].id as number;

describe('business verification', () => {
  it('is unavailable until an admin sets a price', async () => {
    const { client: owner } = await registerVerifiedUser();
    expect((await owner.get('/api/account/verification')).body.offer).toBeNull();
    const res = await owner.post('/api/account/verification', application);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('verification_unavailable');
  });

  it('a business applies, an admin approves after payment, and listings show the badge', async () => {
    const { owner, admin, listing } = await setup();

    const status = (await owner.get('/api/account/verification')).body;
    expect(status).toMatchObject({
      verification: null,
      offer: { priceCents: 1_500_000, durationDays: 365 },
    });

    const applied = await owner.post('/api/account/verification', application);
    expect(applied.status).toBe(201);
    expect(applied.body.verification).toMatchObject({ status: 'pending', active: false });
    expect((await owner.post('/api/account/verification', application)).status).toBe(409);
    await processOutbox();
    expect(sentEmails.find((e) => e.to === 'owner@example.com')?.subject).toMatch(
      /verification request/i,
    );

    // No badge until approved.
    const before = (await client().get(`/api/listings/${listing.slug}`)).body.listing.owner;
    expect(before.verifiedBusiness).toBeNull();

    const queue = (await admin.get('/api/admin/verifications')).body.items;
    expect(queue).toHaveLength(1);
    expect(queue[0]).toMatchObject({ businessName: application.businessName, feeCents: 1_500_000 });
    expect((await admin.get('/api/admin/overview')).body.pendingVerifications).toBe(1);

    const id = await pendingId(admin);
    expect(
      (await admin.post(`/api/admin/verifications/${id}/approve`, { paymentNote: '' })).status,
    ).toBe(400);
    expect(
      (
        await admin.post(`/api/admin/verifications/${id}/approve`, {
          paymentNote: 'Bank transfer, ref NCB-4471',
        })
      ).status,
    ).toBe(204);

    const after = (await client().get(`/api/listings/${listing.slug}`)).body.listing.owner;
    expect(after.verifiedBusiness).toBe('Kingston Tent Rentals Ltd');
    const mine = (await owner.get('/api/account/verification')).body.verification;
    expect(mine).toMatchObject({ status: 'approved', active: true });
    expect(new Date(mine.verifiedUntil).getTime()).toBeGreaterThan(Date.now() + 360 * 86_400_000);
    // Already verified for a year: can't apply again yet.
    expect((await owner.post('/api/account/verification', application)).body.error.code).toBe(
      'already_verified',
    );
  });

  it('admins can reject a request or revoke a badge, with a reason sent by email', async () => {
    const { owner, admin, listing } = await setup();
    await owner.post('/api/account/verification', application);
    const first = await pendingId(admin);
    expect(
      (
        await admin.post(`/api/admin/verifications/${first}/decline`, {
          reason: 'Registration number not found.',
        })
      ).status,
    ).toBe(204);
    expect((await owner.get('/api/account/verification')).body.verification).toMatchObject({
      status: 'rejected',
      decisionReason: 'Registration number not found.',
    });

    // Apply again, get approved, then lose it.
    await owner.post('/api/account/verification', application);
    const second = await pendingId(admin);
    await admin.post(`/api/admin/verifications/${second}/approve`, {
      paymentNote: 'Cash at office',
    });
    await admin.post(`/api/admin/verifications/${second}/decline`, {
      reason: 'Business closed, per the Companies Office.',
    });
    const owner2 = (await client().get(`/api/listings/${listing.slug}`)).body.listing.owner;
    expect(owner2.verifiedBusiness).toBeNull();
    await processOutbox();
    expect(sentEmails.some((e) => /removed/.test(e.subject))).toBe(true);
  });

  it('is staff-only to review, and the fee can never be bought as a listing package', async () => {
    const { owner, listing, packageId } = await setup();
    expect((await owner.get('/api/admin/verifications')).status).toBe(403);
    const checkout = await owner.post(`/api/my/listings/${listing.id}/checkout`, {
      packageIds: [packageId],
    });
    expect(checkout.status).toBe(400);
  });
});
