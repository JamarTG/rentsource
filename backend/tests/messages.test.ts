import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, jamaicaToday } from '@rentsource/shared';
import { db } from '../src/db/client.js';
import { messages } from '../src/db/schema/index.js';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import { emailUnreadMessages } from '../src/modules/messages/messages.service.js';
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

async function setup() {
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
  const { slug } = await createLiveListing(owner, admin);
  await processOutbox();
  sentEmails.length = 0;
  return { owner, renter, admin, slug };
}

const start = (c: ReturnType<typeof client>, slug: string, body = 'Hi, is it free Saturday?') =>
  c.post(`/api/listings/${slug}/conversations`, { body });

describe('direct messages', () => {
  it('a renter can message an owner, and both see the same thread', async () => {
    const { owner, renter, slug } = await setup();
    const res = await start(renter, slug);
    expect(res.status).toBe(201);
    const id = res.body.id;

    expect((await owner.get('/api/my/conversations/unread')).body.unread).toBe(1);
    const inbox = (await owner.get('/api/my/conversations')).body.items;
    expect(inbox[0]).toMatchObject({
      id,
      role: 'owner',
      unread: 1,
      otherParty: { name: 'Ricky R.' },
      lastMessage: { body: 'Hi, is it free Saturday?', mine: false },
    });

    const thread = (await owner.get(`/api/my/conversations/${id}`)).body;
    expect(thread.messages.map((m: { body: string }) => m.body)).toEqual([
      'Hi, is it free Saturday?',
    ]);
    expect((await owner.get('/api/my/conversations/unread')).body.unread).toBe(0);

    const reply = await owner.post(`/api/my/conversations/${id}/messages`, { body: 'Yes it is!' });
    expect(reply.status).toBe(201);
    const renterThread = (await renter.get(`/api/my/conversations/${id}`)).body;
    expect(renterThread.messages.map((m: { mine: boolean }) => m.mine)).toEqual([true, false]);
    expect(renterThread.otherLastReadAt).not.toBeNull();

    const newer = (
      await renter.get(`/api/my/conversations/${id}?after=${renterThread.messages[0].id}`)
    ).body;
    expect(newer.messages).toHaveLength(1);
  });

  it('messaging the same listing again continues the same conversation', async () => {
    const { renter, slug } = await setup();
    const a = await start(renter, slug);
    const b = await start(renter, slug, 'Also, do you deliver?');
    expect(b.body.id).toBe(a.body.id);
    expect((await renter.get(`/api/listings/${slug}/conversation`)).body.id).toBe(a.body.id);
  });

  it('a rental request appears in the conversation', async () => {
    const { owner, renter, slug } = await setup();
    await renter.post(`/api/listings/${slug}/enquiries`, {
      startDate: addDays(jamaicaToday(), 2),
      message: 'Can I rent it this weekend?',
    });
    const [conversation] = (await owner.get('/api/my/conversations')).body.items;
    const thread = (await owner.get(`/api/my/conversations/${conversation.id}`)).body;
    expect(thread.messages[0]).toMatchObject({
      kind: 'request',
      body: 'Can I rent it this weekend?',
    });
    expect(thread.messages[0].request.startDate).toBe(addDays(jamaicaToday(), 2));
  });

  it('keeps conversations private and validates messages', async () => {
    const { owner, renter, slug } = await setup();
    const { id } = (await start(renter, slug)).body;
    const { client: stranger } = await registerVerifiedUser('stranger@example.com', 'Some One');
    expect((await stranger.get(`/api/my/conversations/${id}`)).status).toBe(404);
    expect(
      (await stranger.post(`/api/my/conversations/${id}/messages`, { body: 'hey' })).status,
    ).toBe(404);
    expect((await owner.post(`/api/my/conversations/${id}/messages`, { body: '   ' })).status).toBe(
      400,
    );
    expect((await start(owner, slug)).status).toBe(400);
    expect((await start(client(), slug)).status).toBe(401);
    const { client: unverified } = await registerUser('new@example.com', 'New Person');
    expect((await start(unverified, slug)).status).toBe(403);
  });

  it("can't message someone who has been banned", async () => {
    const { admin, owner, renter, slug } = await setup();
    const { id } = (await start(renter, slug)).body;
    const users = (await admin.get('/api/admin/users?q=ricky')).body.items;
    await admin.post(`/api/admin/users/${users[0].id}/ban`, { reason: 'Spam' });
    const res = await owner.post(`/api/my/conversations/${id}/messages`, { body: 'Hello?' });
    expect(res.status).toBe(409);
  });

  it('emails unread messages once, after a delay, and skips ones already read', async () => {
    const { owner, renter, slug } = await setup();
    const { id } = (await start(renter, slug)).body;
    await renter.post(`/api/my/conversations/${id}/messages`, { body: 'Second message' });

    expect(await emailUnreadMessages()).toBe(0);
    await db.update(messages).set({ createdAt: new Date(Date.now() - 10 * 60 * 1000) });
    expect(await emailUnreadMessages()).toBe(1);
    expect(await emailUnreadMessages()).toBe(0);
    await processOutbox();
    const email = sentEmails.find((e) => e.to === 'owner@example.com');
    expect(email?.subject).toContain('2 new messages');
    expect(email?.text).toContain(`/messages/${id}`);

    await owner.post(`/api/my/conversations/${id}/messages`, { body: 'Reply' });
    await renter.get(`/api/my/conversations/${id}`);
    await db.update(messages).set({ createdAt: new Date(Date.now() - 10 * 60 * 1000) });
    expect(await emailUnreadMessages()).toBe(0);
  });
});
