import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, jamaicaToday } from '@rentsource/shared';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import { sendWantedDigests } from '../src/modules/wanted/wanted.service.js';
import {
  categoryId,
  client,
  createLiveListing,
  parishId,
  registerAdmin,
  registerUser,
  registerVerifiedUser,
  sentEmails,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function postInput(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Need a generator for a wedding',
    description: 'Looking for a quiet generator for Saturday evening, about 6 hours.',
    categoryId: await categoryId('generators'),
    parishId: await parishId('kingston-st-andrew'),
    budgetCents: 800000,
    budgetPeriod: 'day',
    neededFrom: addDays(jamaicaToday(), 3),
    ...overrides,
  };
}

async function setup() {
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
  await createLiveListing(owner, admin);
  await processOutbox();
  sentEmails.length = 0;
  return { owner, admin, renter };
}

describe('wanted posts', () => {
  it('renters post what they need; anyone can browse and filter', async () => {
    const { renter } = await setup();
    expect((await client().post('/api/my/wanted', await postInput())).status).toBe(401);
    const { client: unverified } = await registerUser('new@example.com', 'New Person');
    expect((await unverified.post('/api/my/wanted', await postInput())).status).toBe(403);
    expect(
      (await renter.post('/api/my/wanted', await postInput({ budgetPeriod: null }))).status,
    ).toBe(400);

    const created = await renter.post('/api/my/wanted', await postInput());
    expect(created.status).toBe(201);
    expect(created.body.post).toMatchObject({
      status: 'open',
      poster: { name: 'Ricky R.' },
      viewerIsPoster: true,
    });

    const list = (await client().get('/api/wanted')).body;
    expect(list.total).toBe(1);
    expect((await client().get('/api/wanted?category=tools-equipment')).body.total).toBe(1);
    expect((await client().get('/api/wanted?parish=st-ann')).body.total).toBe(0);
  });

  it('sends owners one daily digest of matching posts, never the poster', async () => {
    const { renter } = await setup();
    await renter.post('/api/my/wanted', await postInput());
    await renter.post(
      '/api/my/wanted',
      await postInput({ title: 'Generator for a nine night', parishId: await parishId('st-ann') }),
    );
    await renter.post(
      '/api/my/wanted',
      await postInput({ title: 'Need a camera', categoryId: await categoryId('cameras') }),
    );
    await processOutbox();
    expect(sentEmails).toHaveLength(0); // nothing goes out per post

    expect(await sendWantedDigests()).toBe(1);
    await processOutbox();
    const digests = sentEmails.filter((e) => e.to === 'owner@example.com');
    expect(digests).toHaveLength(1);
    expect(digests[0]?.subject).toBe('2 people want something you rent out');
    expect(digests[0]?.text).toContain('Need a generator for a wedding');
    expect(digests[0]?.text).toContain('Generator for a nine night');
    expect(digests[0]?.text).not.toContain('Need a camera');
    // Same parish as the owner's listing comes first.
    expect(digests[0]!.text.indexOf('wedding')).toBeLessThan(
      digests[0]!.text.indexOf('nine night'),
    );
    expect(sentEmails.some((e) => e.to === 'renter@example.com')).toBe(false);
  });

  it('only includes posts from the last day', async () => {
    const { renter } = await setup();
    await renter.post('/api/my/wanted', await postInput());
    const tomorrow = new Date(Date.now() + 25 * 60 * 60 * 1000);
    expect(await sendWantedDigests(tomorrow)).toBe(0);
  });

  it('searches by keyword, filters by when it is needed, sorts and counts by category', async () => {
    const { renter } = await setup();
    const { client: other } = await registerVerifiedUser('other@example.com', 'Other Person');
    const today = jamaicaToday();
    await renter.post('/api/my/wanted', await postInput({ neededFrom: addDays(today, 20) }));
    await renter.post(
      '/api/my/wanted',
      await postInput({
        title: 'Tent for a birthday party',
        categoryId: await categoryId('tents-canopies'),
        neededFrom: addDays(today, 2),
      }),
    );
    await other.post(
      '/api/my/wanted',
      await postInput({
        title: 'Any camera for a weekend',
        categoryId: await categoryId('cameras'),
        neededFrom: null,
      }),
    );
    const titles = async (query: string) =>
      (await client().get(`/api/wanted?${query}`)).body.items.map(
        (p: { title: string }) => p.title,
      );

    expect(await titles('q=generator wedding')).toEqual(['Need a generator for a wedding']);
    expect(await titles('q=birthday')).toEqual(['Tent for a birthday party']);
    expect(await titles('soon=1')).toEqual(['Tent for a birthday party']);
    expect(await titles('sort=soonest')).toEqual([
      'Tent for a birthday party',
      'Need a generator for a wedding',
      'Any camera for a weekend',
    ]);
    const { categoryCounts } = (await client().get('/api/wanted?category=cameras')).body;
    expect(categoryCounts).toMatchObject({ generators: 1, cameras: 1 });
  });

  it('refuses a second open post with the same title', async () => {
    const { renter } = await setup();
    await renter.post('/api/my/wanted', await postInput());
    const again = await renter.post('/api/my/wanted', await postInput());
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('duplicate_wanted');
  });

  it('owners reply into a private chat with the poster', async () => {
    const { owner, renter } = await setup();
    const { post } = (await renter.post('/api/my/wanted', await postInput())).body;
    expect((await renter.post(`/api/wanted/${post.id}/conversations`, { body: 'me' })).status).toBe(
      400,
    );

    const reply = await owner.post(`/api/wanted/${post.id}/conversations`, {
      body: 'I have one, J$7,000 a day.',
    });
    expect(reply.status).toBe(201);
    const [conversation] = (await renter.get('/api/my/conversations')).body.items;
    expect(conversation).toMatchObject({
      id: reply.body.id,
      role: 'renter',
      listing: null,
      wanted: { id: post.id, title: 'Need a generator for a wedding', open: true },
      unread: 1,
    });
    expect((await owner.get(`/api/wanted/${post.id}/conversation`)).body.id).toBe(reply.body.id);
    expect((await client().get(`/api/wanted/${post.id}`)).body.post.replyCount).toBe(1);
  });

  it('closed and removed posts disappear; poster limits apply', async () => {
    const { renter, admin } = await setup();
    const { post } = (await renter.post('/api/my/wanted', await postInput())).body;
    await renter.post(`/api/my/wanted/${post.id}/close`);
    expect((await client().get('/api/wanted')).body.total).toBe(0);
    expect((await client().get(`/api/wanted/${post.id}`)).status).toBe(404);
    expect((await renter.get(`/api/wanted/${post.id}`)).status).toBe(200);

    const second = (await renter.post('/api/my/wanted', await postInput())).body.post;
    expect((await renter.post(`/api/admin/wanted/${second.id}/remove`)).status).toBe(403);
    expect((await admin.post(`/api/admin/wanted/${second.id}/remove`)).status).toBe(204);
    expect((await client().get('/api/wanted')).body.total).toBe(0);

    for (let i = 0; i < 5; i++)
      await renter.post('/api/my/wanted', await postInput({ title: `Need item number ${i}` }));
    expect((await renter.post('/api/my/wanted', await postInput())).status).toBe(409);
  });
});
