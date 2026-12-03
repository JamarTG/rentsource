import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import { db } from '../src/db/client.js';
import { conversations, messages } from '../src/db/schema/index.js';
import { processOutbox } from '../src/lib/email/outbox.js';
import { emailUnreadMessages } from '../src/modules/messages/messages.service.js';
import { registerAdmin, registerVerifiedUser, sentEmails, useTestDatabase } from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function setup() {
  const { client: admin } = await registerAdmin();
  const { client: user, user: userRow } = await registerVerifiedUser(
    'user@example.com',
    'Ursula User',
  );
  return { admin, user, userId: userRow.id as number };
}

const ageMessages = () =>
  db.update(messages).set({ createdAt: new Date(Date.now() - 10 * 60 * 1000) });

describe('messages from staff', () => {
  it('an admin messages a user, who sees it from the "JARentSource team" and can reply', async () => {
    const { admin, user, userId } = await setup();
    expect((await admin.get(`/api/admin/users/${userId}/conversation`)).body.id).toBeNull();

    const sent = await admin.post(`/api/admin/users/${userId}/messages`, {
      body: 'Hi, about your listing photos…',
    });
    expect(sent.status).toBe(201);
    const id = sent.body.id as number;

    // The user's view: the team, never the admin's own name.
    const [theirs] = (await user.get('/api/my/conversations')).body.items;
    expect(theirs).toMatchObject({
      id,
      otherParty: { name: 'JARentSource team' },
      staff: { userId: null },
      listing: null,
      wanted: null,
      unread: 1,
    });
    expect(JSON.stringify(theirs)).not.toContain('Site Admin');

    // The admin's view links back to the user.
    const [ours] = (await admin.get('/api/my/conversations')).body.items;
    expect(ours).toMatchObject({ id, otherParty: { name: 'Ursula U.' }, staff: { userId } });

    // Reply, and a second admin message goes into the same chat.
    expect(
      (await user.post(`/api/my/conversations/${id}/messages`, { body: 'Thanks, fixing it' }))
        .status,
    ).toBe(201);
    const again = await admin.post(`/api/admin/users/${userId}/messages`, { body: 'Great!' });
    expect(again.body.id).toBe(id);
    const thread = (await user.get(`/api/my/conversations/${id}`)).body;
    expect(thread.messages.map((m: { body: string }) => m.body)).toEqual([
      'Hi, about your listing photos…',
      'Thanks, fixing it',
      'Great!',
    ]);
  });

  it('emails the user as the team, and the admin when the user replies', async () => {
    const { admin, user, userId } = await setup();
    await processOutbox();
    sentEmails.length = 0; // drop the sign-up emails
    const { id } = (await admin.post(`/api/admin/users/${userId}/messages`, { body: 'Hello!' }))
      .body;
    await ageMessages();
    await emailUnreadMessages();
    await processOutbox();
    const toUser = sentEmails.find((e) => e.to === 'user@example.com');
    expect(toUser?.subject).toBe('A message from the JARentSource team');
    expect(toUser?.html).not.toContain('Site Admin');

    await user.post(`/api/my/conversations/${id}/messages`, { body: 'Hi team' });
    await ageMessages();
    // The admin last read the chat when they wrote, before the (now aged) reply arrived.
    await db.update(conversations).set({ ownerLastReadAt: new Date(Date.now() - 20 * 60 * 1000) });
    await emailUnreadMessages();
    await processOutbox();
    expect(sentEmails.find((e) => e.to === 'admin@example.com')?.subject).toBe(
      'Ursula U. replied to the JARentSource team',
    );
  });

  it('only staff can start these chats, and not with other staff', async () => {
    const { admin, user, userId } = await setup();
    expect((await user.post(`/api/admin/users/${userId}/messages`, { body: 'hi' })).status).toBe(
      403,
    );
    const { user: otherAdmin } = await registerAdmin('second-admin@example.com');
    const res = await admin.post(`/api/admin/users/${otherAdmin.id}/messages`, { body: 'hi' });
    expect(res.status).toBe(409);
  });
});
