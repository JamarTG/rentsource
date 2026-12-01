import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/client.js';
import { listingPromotions } from '../src/db/schema/index.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  categoryId,
  client,
  createLiveListing,
  listingInput,
  registerAdmin,
  registerVerifiedUser,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function setup() {
  const { client: owner } = await registerVerifiedUser();
  const { client: admin } = await registerAdmin();
  return { owner, admin };
}

const search = async (query = '') => (await client().get(`/api/listings?${query}`)).body;
const ids = (items: { id: number }[]) => items.map((l) => l.id);

describe('granting promotions', () => {
  it('only admins can grant them', async () => {
    const { owner, admin } = await setup();
    const { id } = await createLiveListing(owner, admin);
    const res = await owner.post(`/api/admin/listings/${id}/promotions`, {
      type: 'featured',
      days: 7,
    });
    expect(res.status).toBe(403);
  });

  it("can't promote a listing that isn't live", async () => {
    const { owner, admin } = await setup();
    const draft = await owner.post('/api/my/listings', await listingInput());
    const res = await admin.post(`/api/admin/listings/${draft.body.listing.id}/promotions`, {
      type: 'featured',
      days: 7,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('listing_not_live');
  });

  it('a second purchase of the same type extends rather than overlaps', async () => {
    const { owner, admin } = await setup();
    const { id } = await createLiveListing(owner, admin);
    await admin.post(`/api/admin/listings/${id}/promotions`, { type: 'boost', days: 7 });
    const res = await admin.post(`/api/admin/listings/${id}/promotions`, {
      type: 'boost',
      days: 7,
    });
    const [first, second] = res.body.listing.promotions;
    expect(second.startsAt).toBe(first.endsAt);
    expect(second.isActive).toBe(false);
  });

  it('caps how many listings can be Featured at once', async () => {
    const { owner, admin } = await setup(); // tests allow 2 featured slots
    for (let i = 0; i < 2; i++) {
      const { id } = await createLiveListing(owner, admin, { title: `Featured item ${i}` });
      expect(
        (await admin.post(`/api/admin/listings/${id}/promotions`, { type: 'featured', days: 7 }))
          .status,
      ).toBe(201);
    }
    const { id } = await createLiveListing(owner, admin, { title: 'One too many' });
    const res = await admin.post(`/api/admin/listings/${id}/promotions`, {
      type: 'featured',
      days: 7,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('no_featured_slots');
  });
});

describe('promotions in search', () => {
  it('Featured listings appear in the strip and are labelled sponsored', async () => {
    const { owner, admin } = await setup();
    const promoted = await createLiveListing(owner, admin, { title: 'Promoted generator' });
    const plain = await createLiveListing(owner, admin, { title: 'Plain generator' });
    await admin.post(`/api/admin/listings/${promoted.id}/promotions`, {
      type: 'featured',
      days: 7,
    });

    const results = await search();
    expect(ids(results.featured)).toEqual([promoted.id]);
    expect(results.items.find((l: { id: number }) => l.id === promoted.id).promotion).toBe(
      'featured',
    );
    expect(results.items.find((l: { id: number }) => l.id === plain.id).promotion).toBeNull();

    const detail = await client().get(`/api/listings/${promoted.slug}`);
    expect(detail.body.listing.promotion).toBe('featured');
  });

  it('the Featured strip follows the same filters as the results', async () => {
    const { owner, admin } = await setup();
    const { id } = await createLiveListing(owner, admin);
    await admin.post(`/api/admin/listings/${id}/promotions`, { type: 'featured', days: 7 });
    expect(ids((await search('category=tools-equipment')).featured)).toEqual([id]);
    expect((await search('category=sound-music')).featured).toEqual([]);
    expect((await search('page=2')).featured).toEqual([]);
  });

  it('Boosted listings rank first by default, but not when sorting by price', async () => {
    const { owner, admin } = await setup();
    const cheapOld = await createLiveListing(owner, admin, {
      title: 'Cheap boosted',
      priceCents: 100000,
    });
    const pricyNew = await createLiveListing(owner, admin, {
      title: 'Pricey regular',
      priceCents: 900000,
    });
    await admin.post(`/api/admin/listings/${cheapOld.id}/promotions`, { type: 'boost', days: 7 });

    expect(ids((await search()).items)).toEqual([cheapOld.id, pricyNew.id]); // boosted beats newer
    expect(ids((await search('sort=price_desc')).items)).toEqual([pricyNew.id, cheapOld.id]);
  });

  it('never shows a promoted listing that is paused, and ending a promotion removes it', async () => {
    const { owner, admin } = await setup();
    const { id } = await createLiveListing(owner, admin);
    const granted = await admin.post(`/api/admin/listings/${id}/promotions`, {
      type: 'featured',
      days: 7,
    });

    await owner.post(`/api/my/listings/${id}/pause`);
    expect((await search()).featured).toEqual([]);
    expect((await search()).items).toEqual([]);
    await owner.post(`/api/my/listings/${id}/resume`);
    expect(ids((await search()).featured)).toEqual([id]);

    const promotionId = granted.body.listing.promotions[0].id;
    expect((await admin.delete(`/api/admin/promotions/${promotionId}`)).status).toBe(204);
    expect((await search()).featured).toEqual([]);
    const [row] = await db
      .select()
      .from(listingPromotions)
      .where(eq(listingPromotions.id, promotionId));
    expect(row?.cancelledAt).not.toBeNull();
  });

  it('owners can see their promotions', async () => {
    const { owner, admin } = await setup();
    const { id } = await createLiveListing(owner, admin, {
      categoryId: await categoryId('generators'),
    });
    await admin.post(`/api/admin/listings/${id}/promotions`, { type: 'boost', days: 14 });
    const { body } = await owner.get(`/api/my/listings/${id}`);
    expect(body.listing.promotions).toMatchObject([{ type: 'boost', isActive: true }]);
  });
});
