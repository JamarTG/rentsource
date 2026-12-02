import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { addDays, jamaicaToday } from '@rentsource/shared';
import { db } from '../src/db/client.js';
import { enquiries } from '../src/db/schema/index.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  client,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

type Client = ReturnType<typeof client>;

/** A live listing, and a renter who sent a request for tomorrow. */
async function setup() {
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const { id: listingId, slug } = await createLiveListing(owner, admin);
  const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
  const start = addDays(jamaicaToday(), 1);
  const sent = await renter.post(`/api/listings/${slug}/enquiries`, {
    startDate: start,
    endDate: addDays(start, 1),
    fulfilment: 'pickup',
    message: 'Hi, is this free tomorrow?',
  });
  expect(sent.status).toBe(201);
  return { owner, admin, renter, listingId, slug, enquiryId: sent.body.id as number };
}

/** The owner replies in the chat the request opened. */
async function ownerReplies(owner: Client) {
  const [received] = (await owner.get('/api/my/enquiries/received')).body.items;
  const res = await owner.post(`/api/my/conversations/${received.conversationId}/messages`, {
    body: 'Yes, it is free.',
  });
  expect(res.status).toBe(201);
}

/** Move the request's dates into the past, as if the rental has started. */
const startedYesterday = (enquiryId: number) =>
  db
    .update(enquiries)
    .set({ startDate: addDays(jamaicaToday(), -1), endDate: addDays(jamaicaToday(), -1) })
    .where(eq(enquiries.id, enquiryId));

const rate = (c: Client, enquiryId: number, stars: number, comment?: string) =>
  c.put(`/api/my/enquiries/${enquiryId}/rating`, { stars, comment });

const publicRatings = async (slug: string) =>
  (await client().get(`/api/listings/${slug}`)).body.listing.ratings;

describe('star ratings', () => {
  it('only after the owner responded and the start date has passed', async () => {
    const { owner, renter, enquiryId } = await setup();

    let res = await rate(renter, enquiryId, 5);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('owner_not_responded');

    await ownerReplies(owner);
    res = await rate(renter, enquiryId, 5);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('not_started');
    expect((await renter.get('/api/my/enquiries/sent')).body.items[0].canRate).toBe(false);

    await startedYesterday(enquiryId);
    expect((await renter.get('/api/my/enquiries/sent')).body.items[0].canRate).toBe(true);
    expect((await rate(renter, enquiryId, 4, 'Worked great')).status).toBe(204);
  });

  it('only the renter who sent the request can rate, and stars must be 1 to 5', async () => {
    const { owner, renter, enquiryId } = await setup();
    await ownerReplies(owner);
    await startedYesterday(enquiryId);
    expect((await rate(owner, enquiryId, 5)).status).toBe(404);
    const { client: stranger } = await registerVerifiedUser('x@example.com', 'Stranger');
    expect((await rate(stranger, enquiryId, 5)).status).toBe(404);
    expect((await rate(renter, enquiryId, 0)).status).toBe(400);
    expect((await rate(renter, enquiryId, 6)).status).toBe(400);
  });

  it('shows on the listing with the first name, and rating again updates it', async () => {
    const { owner, renter, slug, enquiryId } = await setup();
    expect(await publicRatings(slug)).toEqual({ average: null, count: 0, items: [] });

    await ownerReplies(owner);
    await startedYesterday(enquiryId);
    await rate(renter, enquiryId, 2, 'Late pickup');
    await rate(renter, enquiryId, 4, 'Sorted out, worked great');

    const ratings = await publicRatings(slug);
    expect(ratings).toMatchObject({ average: 4, count: 1 });
    expect(ratings.items[0]).toMatchObject({
      stars: 4,
      comment: 'Sorted out, worked great',
      renterName: 'Ricky R.',
    });
  });

  it('can be reported once; staff hide it from the listing or keep it', async () => {
    const { owner, admin, renter, slug, enquiryId } = await setup();
    await ownerReplies(owner);
    await startedYesterday(enquiryId);
    await rate(renter, enquiryId, 1, 'Terrible');
    const ratingId = (await publicRatings(slug)).items[0].id;

    // The renter can't report their own rating; anyone else signed in can, once.
    expect((await renter.post(`/api/ratings/${ratingId}/reports`, { reason: 'fake' })).status).toBe(
      400,
    );
    expect(
      (await client().post(`/api/ratings/${ratingId}/reports`, { reason: 'fake' })).status,
    ).toBe(401);
    expect(
      (
        await owner.post(`/api/ratings/${ratingId}/reports`, {
          reason: 'fake',
          details: 'Never came',
        })
      ).status,
    ).toBe(201);
    const again = await owner.post(`/api/ratings/${ratingId}/reports`, { reason: 'fake' });
    expect(again.body.alreadyReported).toBe(true);

    // Staff see it, hide it, and it leaves the listing (and the average).
    const [queued] = (await admin.get('/api/admin/ratings')).body.items;
    expect(queued).toMatchObject({ id: ratingId, stars: 1, report: { reason: 'fake' } });
    expect((await owner.get('/api/admin/ratings')).status).toBe(403);
    expect((await admin.post(`/api/admin/ratings/${ratingId}/hide`)).status).toBe(204);
    expect(await publicRatings(slug)).toEqual({ average: null, count: 0, items: [] });
    expect((await admin.get('/api/admin/ratings')).body.items).toHaveLength(0);
    expect((await admin.get('/api/admin/ratings?status=reviewed')).body.items[0]).toMatchObject({
      id: ratingId,
      hidden: true,
    });
  });
});
