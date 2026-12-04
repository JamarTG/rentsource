import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { seedReferenceData } from '../src/db/seed/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import { emailUnreadMessages } from '../src/modules/messages/messages.service.js';
import { db } from '../src/db/client.js';
import { conversations, messages } from '../src/db/schema/index.js';
import {
  app,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  sentEmails,
  testPng,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function chat() {
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: admin } = await registerAdmin();
  const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
  const { slug } = await createLiveListing(owner, admin);
  const { body } = await renter.post(`/api/listings/${slug}/conversations`, {
    body: 'Is it in good shape?',
  });
  return { owner, renter, id: body.id as number };
}

describe('photos in chat', () => {
  it('can be sent with a caption and are seen by both people', async () => {
    const { owner, renter, id } = await chat();
    const sent = await owner
      .upload(`/api/my/conversations/${id}/photos`, await testPng(800, 600))
      .field('caption', 'Here is the scratch');
    expect(sent.status).toBe(201);
    expect(sent.body.message).toMatchObject({ kind: 'photo', body: 'Here is the scratch' });
    expect(sent.body.message.photo.url).toMatch(/^\/uploads\/chat\/.+\.webp$/);

    const thread = (await renter.get(`/api/my/conversations/${id}`)).body;
    const photo = thread.messages.at(-1);
    expect(photo).toMatchObject({ kind: 'photo', mine: false });
    expect(photo.photo.width).toBe(800);

    const inbox = (await renter.get('/api/my/conversations')).body.items;
    expect(inbox[0].lastMessage.body).toBe('📷 Here is the scratch');

    const file = await request(app).get(photo.photo.thumbUrl);
    expect(file.status).toBe(200);
    expect(file.headers['x-robots-tag']).toContain('noindex');
  });

  it('works without a caption, and email alerts say a photo was sent', async () => {
    const { owner, id } = await chat();
    await processOutbox();
    sentEmails.length = 0;
    await owner.upload(`/api/my/conversations/${id}/photos`, await testPng());
    // As if the photo came in an hour ago, after the renter last looked at the chat.
    await db.update(messages).set({ createdAt: new Date(Date.now() - 60 * 60_000) });
    await db
      .update(conversations)
      .set({ renterLastReadAt: new Date(Date.now() - 2 * 60 * 60_000) });
    await emailUnreadMessages();
    await processOutbox();
    expect(sentEmails.find((e) => e.to === 'renter@example.com')?.text).toContain('📷 Photo');
  });

  it("rejects non-images and chats you're not in", async () => {
    const { owner, id } = await chat();
    const bad = await owner.upload(
      `/api/my/conversations/${id}/photos`,
      Buffer.from('not an image'),
      'x.png',
    );
    expect(bad.status).toBe(400);
    const { client: stranger } = await registerVerifiedUser('s@example.com', 'Stranger');
    const res = await stranger.upload(`/api/my/conversations/${id}/photos`, await testPng());
    expect(res.status).toBe(404);
  });
});
