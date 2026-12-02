import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, jamaicaToday } from '@rentsource/shared';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  categoryId,
  createLiveListing,
  parishId,
  registerAdmin,
  registerVerifiedUser,
  TEST_PASSWORD,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

/** Everything that happens on the site should show up in the admin overview's activity feed. */
describe('admin activity feed', () => {
  it('reports Wanted posts, verification, promotions, report decisions, deletions and staff actions', async () => {
    const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
    const { client: admin } = await registerAdmin();
    const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
    const { id, slug } = await createLiveListing(owner, admin);
    const texts = async () =>
      ((await admin.get('/api/admin/overview')).body.activity as { text: string }[]).map(
        (a) => a.text,
      );

    // Wanted post, then staff remove it.
    const { post } = (
      await renter.post('/api/my/wanted', {
        title: 'Need a tent for Saturday',
        description: 'Small tent for a backyard birthday party, about 20 people.',
        categoryId: await categoryId('tents-canopies'),
        parishId: await parishId('kingston-st-andrew'),
        neededFrom: addDays(jamaicaToday(), 3),
      })
    ).body;
    await admin.post(`/api/admin/wanted/${post.id}/remove`);

    // Promotion granted, then ended early.
    await admin.post(`/api/admin/listings/${id}/promotions`, { type: 'boost', days: 7 });
    const promoId = (await admin.get(`/api/admin/listings/${id}`)).body.listing.promotions[0].id;
    await admin.delete(`/api/admin/promotions/${promoId}`);

    // A report kept up.
    await renter.post(`/api/listings/${slug}/reports`, { reason: 'scam', details: 'Seems off.' });
    await admin.post(`/api/admin/listings/${id}/reports/dismiss`);

    // Package price set and changed.
    const pkg = (
      await admin.post('/api/admin/packages', {
        kind: 'verification',
        name: 'Verified business',
        durationDays: 365,
        priceCents: 1_000_000,
      })
    ).body.package;
    await admin.patch(`/api/admin/packages/${pkg.id}`, { priceCents: 1_500_000 });

    // Verification requested and approved.
    await owner.post('/api/account/verification', {
      businessName: 'Olivia Rentals Ltd',
      registrationNumber: '123-456',
      phone: '876-555-1234',
      address: '1 Main Street, Kingston',
    });
    const [request] = (await admin.get('/api/admin/verifications')).body.items;
    await admin.post(`/api/admin/verifications/${request.id}/approve`, { paymentNote: 'Cash' });

    const feed = await texts();
    const expected = [
      'Ricky Renter posted on Wanted: "Need a tent for Saturday"',
      'Site Admin removed the Wanted post "Need a tent for Saturday"',
      'Site Admin made "Honda 6500W Generator" Boosted in search',
      'Site Admin ended the Boosted in search promotion on "Honda 6500W Generator"',
      'Site Admin kept "Honda 6500W Generator" up after reports',
      'Site Admin added the Business verification package "Verified business" at J$10,000 for 365 days',
      'Site Admin changed the Business verification package "Verified business": price J$10,000 → J$15,000',
      'Olivia Owner asked to verify Olivia Rentals Ltd',
      'Site Admin verified Olivia Rentals Ltd',
    ];
    for (const text of expected) {
      expect(
        feed.some((line) => line.replace(/ /g, ' ') === text),
        text,
      ).toBe(true);
    }

    // Deleting an account also deletes its Wanted posts; the deletion itself is reported.
    await renter.post('/api/account/delete', { password: TEST_PASSWORD });
    expect(await texts()).toContain('Someone deleted their account');
  });
});
