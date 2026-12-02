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

const HOUR_MS = 60 * 60 * 1000;

function request() {
  const start = addDays(jamaicaToday(), 1);
  return {
    startDate: start,
    endDate: addDays(start, 2),
    fulfilment: 'pickup',
    message: 'Hi, is this available for the weekend?',
  };
}

/** An owner with a live listing and `count` renters who each sent one request. */
async function setup(count: number) {
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const { slug } = await createLiveListing(owner, admin);
  const renters = [];
  for (let i = 0; i < count; i++) {
    const { client: renter } = await registerVerifiedUser(`renter${i}@example.com`, `Renter ${i}`);
    const res = await renter.post(`/api/listings/${slug}/enquiries`, request());
    expect(res.status).toBe(201);
    renters.push(renter);
  }
  const received = (await owner.get('/api/my/enquiries/received')).body.items as {
    id: number;
    conversationId: number;
  }[];
  return { owner, slug, renters, received };
}

/** Pretends every request was sent `hours` ago. */
async function ageRequests(hours: number) {
  await db.update(enquiries).set({ createdAt: new Date(Date.now() - hours * HOUR_MS) });
}

const ownerOf = async (slug: string) =>
  (await client().get(`/api/listings/${slug}`)).body.listing.owner;

describe('owner response signals', () => {
  it('stay hidden until the owner has had enough requests', async () => {
    const { slug } = await setup(2);
    await ageRequests(72);
    expect((await ownerOf(slug)).response).toBeNull();
  });

  it('do not count fresh unanswered requests against the owner', async () => {
    const { slug } = await setup(3);
    expect((await ownerOf(slug)).response).toBeNull();
  });

  it('count a chat reply or a status change as a response', async () => {
    const { owner, slug, received } = await setup(4);
    await ageRequests(3);

    // Chat reply to the first, status change on the second, the rest unanswered.
    const sent = await owner.post(`/api/my/conversations/${received[0]!.conversationId}/messages`, {
      body: 'Yes, it is available.',
    });
    expect(sent.status).toBe(201);
    expect(
      (await owner.patch(`/api/my/enquiries/${received[1]!.id}`, { status: 'closed' })).status,
    ).toBe(204);

    const rows = await db.select().from(enquiries);
    expect(rows.filter((r) => r.ownerRespondedAt !== null)).toHaveLength(2);

    // Unanswered ones count once the 48-hour grace period is over.
    await db
      .update(enquiries)
      .set({ createdAt: new Date(Date.now() - 72 * HOUR_MS) })
      .where(eq(enquiries.id, received[2]!.id));
    await db
      .update(enquiries)
      .set({ createdAt: new Date(Date.now() - 72 * HOUR_MS) })
      .where(eq(enquiries.id, received[3]!.id));
    expect((await ownerOf(slug)).response).toEqual({ rate: 50, replyTime: 'hours' });
  });

  it('keep the first response time', async () => {
    const { owner, received } = await setup(1);
    const id = received[0]!.id;
    await owner.patch(`/api/my/enquiries/${id}`, { status: 'replied' });
    const [first] = await db.select().from(enquiries).where(eq(enquiries.id, id));
    await owner.patch(`/api/my/enquiries/${id}`, { status: 'closed' });
    const [second] = await db.select().from(enquiries).where(eq(enquiries.id, id));
    expect(second!.ownerRespondedAt).toEqual(first!.ownerRespondedAt);
  });

  it('ignore messages from the renter', async () => {
    const { renters, received } = await setup(1);
    await renters[0]!.post(`/api/my/conversations/${received[0]!.conversationId}/messages`, {
      body: 'Just checking in.',
    });
    const [row] = await db.select().from(enquiries);
    expect(row!.ownerRespondedAt).toBeNull();
  });

  it('show owners when each renter joined', async () => {
    const { owner } = await setup(1);
    const [item] = (await owner.get('/api/my/enquiries/received')).body.items;
    expect(typeof item.renter.memberSince).toBe('string');
  });
});
