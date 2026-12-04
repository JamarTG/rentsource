import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import {
  checkListing,
  findBadWords,
  findContactDetails,
  isShouting,
} from '../src/modules/moderation/auto-check.js';
import {
  client,
  createLiveListing,
  listingInput,
  registerAdmin,
  registerVerifiedUser,
  sentEmails,
  testPng,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

describe('the word check', () => {
  it('catches English and Jamaican swear words, including look-alike spellings', () => {
    expect(findBadWords('Big generator, bloodclaat strong')).toEqual(['bloodclaat']);
    expect(findBadWords('Rass! it work good')).toEqual(['Rass']);
    expect(findBadWords('no sh1t, B0MBO quality')).toEqual(['sh1t', 'B0MBO']);
    expect(findBadWords('what the FUCKERY')).toEqual(['FUCKERY']);
  });

  it('leaves innocent words alone', () => {
    const text =
      'First class glass cabinet, grass cutter, passenger van, cockpit cover, Scunthorpe, Dickens set, assessment, classic bass speaker';
    expect(findBadWords(text)).toEqual([]);
  });
});

describe('the contact check', () => {
  it('finds phone numbers, emails and links', () => {
    expect(findContactDetails('Call 876-555-1234 or 555 1234')).toEqual([
      '876-555-1234',
      '555 1234',
    ]);
    expect(findContactDetails('Email me@site.com')).toContain('me@site.com');
    expect(findContactDetails('See www.mysite.com/rentals')).toEqual(['www.mysite.com/rentals']);
  });

  it("doesn't mistake prices, wattage or sizes for contact details", () => {
    expect(findContactDetails('J$4,500 a day, 6500W, 12 x 20 tent, fits 2025 models')).toEqual([]);
  });
});

describe('the shouting check', () => {
  it('flags mostly-capital text that is long enough to mean it', () => {
    expect(isShouting('BIG GENERATOR FOR RENT', 8)).toBe(true);
    expect(isShouting('JBL speaker', 8)).toBe(false);
    expect(isShouting('TV', 8)).toBe(false);
  });
});

describe('checkListing', () => {
  it('puts each problem under the field it is in', () => {
    const result = checkListing({
      title: 'Generator',
      description: 'Good generator, call 876-555-1234',
      conditions: 'No rass business',
      priceCents: 100,
    });
    expect(result.flags.map((f) => f.kind)).toEqual(['language', 'contact', 'price']);
    expect(Object.keys(result.fieldErrors).sort()).toEqual([
      'conditions',
      'description',
      'priceCents',
    ]);
  });
});

describe('submitting a listing', () => {
  async function draftWithPhoto(owner: ReturnType<typeof client>, overrides = {}) {
    // Saved as a draft even if flagged, so the posting step can be tested.
    const { body } = await owner.post(
      '/api/my/listings?sendToReview=1',
      await listingInput(overrides),
    );
    await owner.upload(`/api/my/listings/${body.listing.id}/photos`, await testPng());
    return body.listing as { id: number; slug: string };
  }

  it('puts a clean listing live straight away, with no review', async () => {
    const { client: owner } = await registerVerifiedUser();
    const listing = await draftWithPhoto(owner);

    const res = await owner.post(`/api/my/listings/${listing.id}/submit`);
    expect(res.status).toBe(200);
    expect(res.body.listing.status).toBe('active');
    expect((await client().get(`/api/listings/${listing.slug}`)).status).toBe(200);
  });

  it("shows the owner what looks off, and doesn't send it anywhere", async () => {
    const { client: owner } = await registerVerifiedUser();
    const listing = await draftWithPhoto(owner, {
      description: 'Strong generator, bloodclaat loud. Call 876-555-1234.',
    });

    const res = await owner.post(`/api/my/listings/${listing.id}/submit`);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('auto_flagged');
    expect(res.body.error.fieldErrors.description).toHaveLength(2);
    expect((await owner.get(`/api/my/listings/${listing.id}`)).body.listing.status).toBe('draft');
  });

  it('lets the owner send it to staff anyway; staff see why, and approval clears it', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const listing = await draftWithPhoto(owner, { priceCents: 100 });

    const sent = await owner.post(`/api/my/listings/${listing.id}/submit?sendToReview=1`);
    expect(sent.body.listing.status).toBe('pending_review');
    expect((await client().get(`/api/listings/${listing.slug}`)).status).toBe(404);

    // Staff hear about it...
    await processOutbox();
    expect(
      sentEmails.some((e) => e.to === 'admin@example.com' && /Check this listing/.test(e.subject)),
    ).toBe(true);

    // ...and see what was found.
    const queued = await admin.get(`/api/admin/listings/${listing.id}`);
    expect(queued.body.listing.autoFlags).toEqual([
      { kind: 'price', label: 'Price looks too low', words: [] },
    ]);

    const approved = await admin.post(`/api/admin/listings/${listing.id}/approve`);
    expect(approved.body.listing).toMatchObject({ status: 'active', autoFlags: [] });
  });

  it('catches a second listing with the same title', async () => {
    const { client: owner } = await registerVerifiedUser();
    const first = await draftWithPhoto(owner);
    await owner.post(`/api/my/listings/${first.id}/submit`);
    const second = await draftWithPhoto(owner);

    const res = await owner.post(`/api/my/listings/${second.id}/submit`);
    expect(res.status).toBe(422);
    expect(res.body.error.fieldErrors.title[0]).toMatch(/already have a listing/);
  });
});

describe('editing a live listing', () => {
  it("re-checks edits, so swear words can't be added after it goes live", async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { id, slug } = await createLiveListing(owner, admin);
    const dirty = await listingInput({ description: 'Big generator. Rass loud, but it work.' });

    // Not saved: the owner is told what to fix.
    const res = await owner.put(`/api/my/listings/${id}`, dirty);
    expect(res.status).toBe(422);
    expect(res.body.error.fieldErrors.description[0]).toMatch(/offensive words/);
    expect((await client().get(`/api/listings/${slug}`)).body.listing.description).not.toMatch(
      /Rass/,
    );

    // Sent anyway: hidden until staff approve it.
    const sent = await owner.put(`/api/my/listings/${id}?sendToReview=1`, dirty);
    expect(sent.body.listing.status).toBe('pending_review');
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(404);
  });

  it('saves clean edits as usual', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { client: admin } = await registerAdmin();
    const { id } = await createLiveListing(owner, admin);

    const res = await owner.put(
      `/api/my/listings/${id}`,
      await listingInput({ description: 'Quiet petrol generator, runs a whole house all night.' }),
    );
    expect(res.status).toBe(200);
    expect(res.body.listing.status).toBe('active');
  });
});

describe('everywhere people write', () => {
  it('checks drafts while they are being edited, not only when posted', async () => {
    const { client: owner } = await registerVerifiedUser();
    const { body } = await owner.post('/api/my/listings', await listingInput());
    const res = await owner.put(
      `/api/my/listings/${body.listing.id}`,
      await listingInput({ description: 'IDK fuck this, just rent it' }),
    );
    expect(res.status).toBe(422);
    expect(res.body.error.fieldErrors.description[0]).toMatch(/offensive words/);
  });

  it('checks a new listing when it is first saved', async () => {
    const { client: owner } = await registerVerifiedUser();
    const res = await owner.post(
      '/api/my/listings',
      await listingInput({ title: 'Rass generator for rent' }),
    );
    expect(res.status).toBe(422);
    expect(res.body.error.fieldErrors.title).toBeDefined();
  });

  it('checks Wanted posts, which go live straight away', async () => {
    const { client: c } = await registerVerifiedUser();
    const post = {
      title: 'Need a bloodclaat generator',
      description: 'For a party this weekend, call 876-555-1234',
      categoryId: (await listingInput()).categoryId,
      parishId: (await listingInput()).parishId,
    };
    const res = await c.post('/api/my/wanted', post);
    expect(res.status).toBe(422);
    expect(Object.keys(res.body.error.fieldErrors).sort()).toEqual(['description', 'title']);

    const clean = await c.post('/api/my/wanted', {
      ...post,
      title: 'Need a generator',
      description: 'For a party this weekend in Kingston.',
    });
    expect(clean.status).toBe(201);
  });
});
