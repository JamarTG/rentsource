import { env } from '../src/config/env.js';
import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/client.js';
import { listings, users } from '../src/db/schema/index.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import { expireListings } from '../src/modules/listings/listings.jobs.js';
import {
  categoryId,
  client,
  createLiveListing,
  listingInput,
  registerAdmin,
  registerUser,
  registerVerifiedUser,
  testPng,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

describe('creating listings', () => {
  it('requires a confirmed email', async () => {
    const { client: c } = await registerUser();
    const res = await c.post('/api/my/listings', await listingInput());
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('email_not_verified');
  });

  it('creates a draft with a readable slug', async () => {
    const { client: c } = await registerVerifiedUser();
    const res = await c.post('/api/my/listings', await listingInput());
    expect(res.status).toBe(201);
    expect(res.body.listing).toMatchObject({
      status: 'draft',
      title: 'Honda 6500W Generator',
      priceCents: 450000,
    });
    expect(res.body.listing.slug).toMatch(/^honda-6500w-generator-[a-z0-9]{6}$/);
  });

  it('rejects a parent category that has subcategories', async () => {
    const { client: c } = await registerVerifiedUser();
    const res = await c.post(
      '/api/my/listings',
      await listingInput({ categoryId: await categoryId('tools-equipment') }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.fieldErrors.categoryId).toBeDefined();
  });

  it('requires pickup or delivery', async () => {
    const { client: c } = await registerVerifiedUser();
    const res = await c.post(
      '/api/my/listings',
      await listingInput({ pickupAvailable: false, deliveryAvailable: false }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.fieldErrors.pickupAvailable).toBeDefined();
  });

  it("doesn't let one owner see or change another owner's listing", async () => {
    const { client: owner } = await registerVerifiedUser('owner@example.com');
    const { client: other } = await registerVerifiedUser('other@example.com');
    const { body } = await owner.post('/api/my/listings', await listingInput());
    const id = body.listing.id;

    expect((await other.get(`/api/my/listings/${id}`)).status).toBe(404);
    expect(
      (await other.put(`/api/my/listings/${id}`, await listingInput({ title: 'Hijacked title' })))
        .status,
    ).toBe(404);
    expect((await other.delete(`/api/my/listings/${id}`)).status).toBe(404);
    expect((await other.upload(`/api/my/listings/${id}/photos`, await testPng())).status).toBe(404);
  });
});

describe('photos', () => {
  it('accepts real images and re-encodes them as WebP', async () => {
    const { client: c } = await registerVerifiedUser();
    const { body } = await c.post('/api/my/listings', await listingInput());
    const res = await c.upload(
      `/api/my/listings/${body.listing.id}/photos`,
      await testPng(2400, 1800),
    );
    expect(res.status).toBe(201);
    const [photo] = res.body.listing.photos;
    expect(photo.url).toMatch(/^\/uploads\/listings\/[0-9a-f-]+\.webp$/);
    expect(photo.width).toBe(1600); // resized down

    const file = await client().get(photo.url);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/webp');
  });

  it('rejects files that are not images, whatever their name says', async () => {
    const { client: c } = await registerVerifiedUser();
    const { body } = await c.post('/api/my/listings', await listingInput());
    const res = await c.upload(
      `/api/my/listings/${body.listing.id}/photos`,
      Buffer.from('<?php echo "hi"; ?>'),
      'photo.jpg',
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('invalid_image');
  });

  it('needs at least one photo before submitting for review', async () => {
    const { client: c } = await registerVerifiedUser();
    const { body } = await c.post('/api/my/listings', await listingInput());
    const res = await c.post(`/api/my/listings/${body.listing.id}/submit`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('photo_required');
  });
});

describe('moderation', () => {
  it('only admins can approve', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { body } = await owner.post('/api/my/listings', await listingInput());
    const res = await owner.post(`/api/admin/listings/${body.listing.id}/approve`);
    expect(res.status).toBe(403);
  });

  it('approval makes the listing live for the configured period', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { id } = await createLiveListing(owner, admin);

    const { body } = await owner.get(`/api/my/listings/${id}`);
    expect(body.listing.status).toBe('active');
    const days = (Date.parse(body.listing.expiresAt) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(env.LISTING_DAYS - 0.1);
    expect(days).toBeLessThanOrEqual(env.LISTING_DAYS);
  });

  it('rejection records the reason and lets the owner fix it and resubmit', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    // A flagged listing the owner sent to staff anyway (a clean one would go live on submit).
    const { body } = await owner.post(
      '/api/my/listings?sendToReview=1',
      await listingInput({ priceCents: 100 }),
    );
    const id = body.listing.id;
    await owner.upload(`/api/my/listings/${id}/photos`, await testPng());
    await owner.post(`/api/my/listings/${id}/submit?sendToReview=1`);

    const rejected = await admin.post(`/api/admin/listings/${id}/reject`, {
      reason: 'Please check the price.',
    });
    expect(rejected.body.listing).toMatchObject({
      status: 'rejected',
      moderationReason: 'Please check the price.',
    });

    await owner.put(`/api/my/listings/${id}`, await listingInput());
    const resubmitted = await owner.post(`/api/my/listings/${id}/submit`);
    expect(resubmitted.body.listing).toMatchObject({ status: 'active', moderationReason: null });
  });
});

describe('public browsing', () => {
  it('only shows live listings to the public', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const live = await createLiveListing(owner, admin);
    const draft = await owner.post(
      '/api/my/listings',
      await listingInput({ title: 'Draft pressure washer' }),
    );

    const search = await client().get('/api/listings');
    expect(search.body.items.map((l: { id: number }) => l.id)).toEqual([live.id]);
    expect((await client().get(`/api/listings/${draft.body.listing.slug}`)).status).toBe(404);
    // ...but the owner can preview their own draft.
    const preview = await owner.get(`/api/listings/${draft.body.listing.slug}`);
    expect(preview.status).toBe(200);
    expect(preview.body.listing.isPreview).toBe(true);
  });

  it('lets the owner change availability on its own', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { id, slug } = await createLiveListing(owner, admin);

    const res = await owner.post(`/api/my/listings/${id}/availability`, {
      availabilityStatus: 'unavailable',
    });
    expect(res.status).toBe(200);
    expect(res.body.listing.availabilityStatus).toBe('unavailable');

    const pub = await client().get(`/api/listings/${slug}`);
    expect(pub.body.listing.availabilityStatus).toBe('unavailable');

    const bad = await owner.post(`/api/my/listings/${id}/availability`, {
      availabilityStatus: 'soon',
    });
    expect(bad.status).toBe(400);

    const { client: stranger } = await registerVerifiedUser('stranger@example.com');
    const other = await stranger.post(`/api/my/listings/${id}/availability`, {
      availabilityStatus: 'available',
    });
    expect(other.status).toBe(404);
  });

  it('hides paused, expired and suspended listings, and listings of suspended owners', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { id, slug } = await createLiveListing(owner, admin);
    const visible = async () => (await client().get(`/api/listings/${slug}`)).status === 200;

    expect(await visible()).toBe(true);
    await owner.post(`/api/my/listings/${id}/pause`);
    expect(await visible()).toBe(false);
    await owner.post(`/api/my/listings/${id}/resume`);
    expect(await visible()).toBe(true);

    await db.update(users).set({ status: 'suspended' }).where(eq(users.email, 'owner@example.com'));
    expect(await visible()).toBe(false);
    await db.update(users).set({ status: 'active' }).where(eq(users.email, 'owner@example.com'));

    await admin.post(`/api/admin/listings/${id}/suspend`, {
      reason: 'Reported as misleading by several renters.',
    });
    expect(await visible()).toBe(false);
    await admin.post(`/api/admin/listings/${id}/reinstate`);
    expect(await visible()).toBe(true);

    // Expiry is enforced by the query itself, even before the expiry job runs.
    await db
      .update(listings)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(listings.id, id));
    expect(await visible()).toBe(false);
    expect(await expireListings()).toBe(1);
    expect((await owner.get(`/api/my/listings/${id}`)).body.listing.status).toBe('expired');
  });

  it('searches by keyword, category (including subcategories), parish and price', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const generator = await createLiveListing(owner, admin);
    const speaker = await createLiveListing(owner, admin, {
      title: 'JBL PartyBox 710 speaker',
      description:
        'Loud Bluetooth party speaker with lights, great for yard parties and small events.',
      categoryId: await categoryId('speakers-sound-systems'),
      parishId: (await client().get('/api/parishes')).body.parishes.find(
        (p: { slug: string }) => p.slug === 'st-james',
      ).id,
      priceCents: 800000,
    });
    const ids = async (query: string) =>
      (await client().get(`/api/listings?${query}`)).body.items.map((l: { id: number }) => l.id);

    expect(await ids('q=generator')).toEqual([generator.id]);
    expect(await ids('q=gen')).toEqual([generator.id]); // prefix match
    expect(await ids('q=party')).toEqual([speaker.id]);
    expect(await ids('category=tools-equipment')).toEqual([generator.id]); // parent includes children
    expect(await ids('parish=st-james')).toEqual([speaker.id]);
    expect(await ids('maxPrice=5000')).toEqual([generator.id]);
    expect(await ids('sort=price_desc')).toEqual([speaker.id, generator.id]);

    // Sidebar counts: parents include subcategories, and follow every filter except category.
    const counts = async (query: string) =>
      (await client().get(`/api/listings?${query}`)).body.categoryCounts;
    expect(await counts('')).toMatchObject({
      'tools-equipment': 1,
      generators: 1,
      'sound-music': 1,
    });
    expect(await counts('q=party')).toEqual({ 'sound-music': 1, 'speakers-sound-systems': 1 });
    expect(await counts('category=generators')).toMatchObject({ 'sound-music': 1, generators: 1 });
    expect(await ids('q=%2B%2B%22%3E*')).toHaveLength(2); // operators only: treated as no keyword
  });

  it('never includes owner contact details in public responses', async () => {
    const { client: owner } = await registerVerifiedUser('owner@example.com', 'Jamari McFarlane');
    const { client: admin } = await registerAdmin();
    const { slug } = await createLiveListing(owner, admin);

    const res = await client().get(`/api/listings/${slug}`);
    expect(res.body.listing.owner).toEqual({
      displayName: 'Jamari M.',
      memberSince: expect.any(String),
      verifiedBusiness: null,
      response: null,
    });
    expect(JSON.stringify(res.body)).not.toContain('owner@example.com');
  });
});

describe('contact details', () => {
  it('require login', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { slug } = await createLiveListing(owner, admin);
    const res = await client().get(`/api/listings/${slug}/contact`);
    expect(res.status).toBe(401);
  });

  it('show only the methods the owner chose', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { client: renter } = await registerUser('renter@example.com', 'Renter Person');
    const { slug } = await createLiveListing(owner, admin);

    const defaults = await renter.get(`/api/listings/${slug}/contact`);
    expect(defaults.body.contact).toEqual({
      ownerName: 'Test O.',
      email: 'owner@example.com',
      phone: null,
      whatsappNumber: null,
      whatsappUrl: null,
    });

    const saved = await owner.put('/api/account/contact', {
      showEmail: false,
      phoneNumber: '',
      showPhone: false,
      whatsappNumber: '876-555-1234',
      showWhatsapp: true,
    });
    expect(saved.status).toBe(200);

    const updated = await renter.get(`/api/listings/${slug}/contact`);
    expect(updated.body.contact).toEqual({
      ownerName: 'Test O.',
      email: null,
      phone: null,
      whatsappNumber: '876-555-1234',
      whatsappUrl: 'https://wa.me/18765551234',
    });
  });

  it('tells everyone which methods exist, but never the details themselves', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { slug } = await createLiveListing(owner, admin);
    await owner.put('/api/account/contact', {
      showEmail: true,
      phoneNumber: '876-555-0101',
      showPhone: true,
      whatsappNumber: '876-555-0102',
      showWhatsapp: true,
    });

    const res = await client().get(`/api/listings/${slug}`);
    expect(res.body.listing.contactMethods).toEqual(['whatsapp', 'phone', 'email']);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('555-0101');
    expect(body).not.toContain('555-0102');
    expect(body).not.toContain('owner@example.com');
  });

  it('offers email only until the owner adds other methods', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { slug } = await createLiveListing(owner, admin);
    const res = await client().get(`/api/listings/${slug}`);
    expect(res.body.listing.contactMethods).toEqual(['email']);
  });

  it('owners must keep at least one contact method', async () => {
    const { client: owner } = await registerVerifiedUser();
    const res = await owner.put('/api/account/contact', {
      showEmail: false,
      phoneNumber: null,
      showPhone: false,
      whatsappNumber: null,
      showWhatsapp: false,
    });
    expect(res.status).toBe(400);
  });
});

describe('delivery fee', () => {
  it('is saved, shown on cards, and dropped when delivery is off', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { slug, id } = await createLiveListing(owner, admin, {
      deliveryAvailable: true,
      deliveryFeeCents: 150000,
    });
    const detail = (await client().get(`/api/listings/${slug}`)).body.listing;
    expect(detail).toMatchObject({ deliveryAvailable: true, deliveryFeeCents: 150000 });
    const card = (await client().get('/api/listings')).body.items.find(
      (l: { id: number }) => l.id === id,
    );
    expect(card).toMatchObject({ deliveryAvailable: true, deliveryFeeCents: 150000 });

    expect(
      (await owner.put(`/api/my/listings/${id}`, await listingInput({ deliveryFeeCents: -5 })))
        .status,
    ).toBe(400);
    await owner.put(
      `/api/my/listings/${id}`,
      await listingInput({ deliveryAvailable: false, deliveryFeeCents: 150000 }),
    );
    const after = (await client().get(`/api/listings/${slug}`)).body.listing;
    expect(after.deliveryFeeCents).toBeNull();
  });
});

describe('delivery, pickup and new filters', () => {
  it('filters by delivery, free delivery, pickup and new listings', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const pickupOnly = await createLiveListing(owner, admin, { title: 'Pickup only drill' });
    const paidDelivery = await createLiveListing(owner, admin, {
      title: 'Paid delivery tent',
      pickupAvailable: false,
      deliveryAvailable: true,
      deliveryFeeCents: 150000,
    });
    const freeDelivery = await createLiveListing(owner, admin, {
      title: 'Free delivery speaker',
      pickupAvailable: false,
      deliveryAvailable: true,
      deliveryFeeCents: 0,
    });
    const ids = async (query: string) =>
      ((await client().get(`/api/listings?${query}`)).body.items as { id: number }[])
        .map((l) => l.id)
        .sort();

    expect(await ids('delivery=1')).toEqual([paidDelivery.id, freeDelivery.id].sort());
    expect(await ids('delivery=free')).toEqual([freeDelivery.id]);
    expect(await ids('pickup=1')).toEqual([pickupOnly.id]);
    expect(await ids('delivery=1&pickup=1')).toEqual([]);
    expect((await client().get('/api/listings?delivery=teleport')).status).toBe(400);

    await db
      .update(listings)
      .set({ activatedAt: new Date(Date.now() - 10 * 86_400_000) })
      .where(eq(listings.id, pickupOnly.id));
    expect(await ids('new=1')).toEqual([paidDelivery.id, freeDelivery.id].sort());
  });
});
