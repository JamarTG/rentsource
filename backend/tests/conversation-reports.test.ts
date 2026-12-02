import { beforeEach, describe, expect, it } from 'vitest';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  client,
  createLiveListing,
  registerAdmin,
  registerVerifiedUser,
  TEST_PASSWORD,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

/** An owner with a live listing, and a renter who has started a chat about it. */
async function setup() {
  const { client: owner, user: ownerUser } = await registerVerifiedUser(
    'owner@example.com',
    'Olivia Owner',
  );
  const { client: admin } = await registerAdmin();
  const { client: renter, user: renterUser } = await registerVerifiedUser(
    'renter@example.com',
    'Ricky Renter',
  );
  const { slug } = await createLiveListing(owner, admin);
  const started = await renter.post(`/api/listings/${slug}/conversations`, {
    body: 'Hi, is it free Saturday?',
  });
  const id: number = started.body.id;
  await owner.post(`/api/my/conversations/${id}/messages`, {
    body: 'Send J$20,000 to my account first.',
  });
  return { owner, ownerUser, renter, renterUser, admin, id };
}

const report = { reason: 'scam', details: 'Wants money before I see the item.' };

describe('reporting a conversation', () => {
  it('lets either person report the other, with a copy of the messages for staff', async () => {
    const { renter, admin, ownerUser, id } = await setup();
    const res = await renter.post(`/api/my/conversations/${id}/reports`, report);
    expect(res.status).toBe(201);
    expect(res.body.alreadyReported).toBe(false);

    const list = await admin.get('/api/admin/conversation-reports');
    expect(list.status).toBe(200);
    const [item] = list.body.items;
    expect(item.reason).toBe('scam');
    expect(item.reported.id).toBe(ownerUser.id);
    expect(item.reporter.fullName).toBe('Ricky Renter');
    expect(item.subject).toMatch(/^Listing: /);
    expect(item.transcript.map((m: { fromReporter: boolean }) => m.fromReporter)).toEqual([
      true,
      false,
    ]);
    expect(item.transcript[1].body).toBe('Send J$20,000 to my account first.');

    expect((await admin.get('/api/admin/overview')).body.openReports).toBe(1);
  });

  it('only allows people in the conversation', async () => {
    const { id } = await setup();
    const { client: stranger } = await registerVerifiedUser('x@example.com', 'Stranger');
    expect((await stranger.post(`/api/my/conversations/${id}/reports`, report)).status).toBe(404);
    expect((await client().post(`/api/my/conversations/${id}/reports`, report)).status).toBe(401);
  });

  it('validates the reason', async () => {
    const { renter, id } = await setup();
    const res = await renter.post(`/api/my/conversations/${id}/reports`, { reason: 'bad' });
    expect(res.status).toBe(400);
  });

  it('keeps one open report per person per chat, and allows a new one after review', async () => {
    const { renter, admin, id } = await setup();
    await renter.post(`/api/my/conversations/${id}/reports`, report);
    const again = await renter.post(`/api/my/conversations/${id}/reports`, report);
    expect(again.status).toBe(200);
    expect(again.body.alreadyReported).toBe(true);

    const [item] = (await admin.get('/api/admin/conversation-reports')).body.items;
    const resolved = await admin.post(`/api/admin/conversation-reports/${item.id}/resolve`, {
      resolution: 'dismissed',
    });
    expect(resolved.status).toBe(204);
    expect((await admin.get('/api/admin/conversation-reports')).body.items).toHaveLength(0);
    const reviewed = (await admin.get('/api/admin/conversation-reports?status=resolved')).body
      .items;
    expect(reviewed[0].resolution).toBe('dismissed');

    const afterReview = await renter.post(`/api/my/conversations/${id}/reports`, report);
    expect(afterReview.status).toBe(201);
  });

  it('keeps the transcript after the reported person deletes their account', async () => {
    const { owner, renter, admin, id } = await setup();
    await renter.post(`/api/my/conversations/${id}/reports`, report);
    const deleted = await owner.post('/api/account/delete', { password: TEST_PASSWORD });
    expect(deleted.status).toBeLessThan(300);

    const [item] = (await admin.get('/api/admin/conversation-reports')).body.items;
    expect(item.reported.status).toBe('deleted');
    expect(item.transcript[1].body).toBe('Send J$20,000 to my account first.');
  });

  it("can't be used on chats with staff", async () => {
    const { admin, renter, renterUser } = await setup();
    const staff = await admin.post(`/api/admin/users/${renterUser.id}/messages`, {
      body: 'Hello from the team.',
    });
    const res = await renter.post(`/api/my/conversations/${staff.body.id}/reports`, report);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('staff_conversation');
  });

  it('is staff-only to review', async () => {
    const { renter } = await setup();
    expect((await renter.get('/api/admin/conversation-reports')).status).toBe(403);
  });
});
