import { beforeEach, describe, expect, it } from 'vitest';
import { addDays, jamaicaToday } from '@rentsource/shared';
import { seedReferenceData } from '../src/db/seed/index.js';
import {
  client,
  createLiveListing,
  registerAdmin,
  registerUser,
  registerVerifiedUser,
  TEST_PASSWORD,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
beforeEach(seedReferenceData);

async function setup() {
  const { client: admin } = await registerAdmin();
  const { client: owner } = await registerVerifiedUser('owner@example.com', 'Olivia Owner');
  const { client: renter } = await registerVerifiedUser('renter@example.com', 'Ricky Renter');
  const { slug } = await createLiveListing(owner, admin);
  await renter.post(`/api/listings/${slug}/enquiries`, {
    startDate: addDays(jamaicaToday(), 1),
    message: 'Hi, is this available?',
  });
  const list = (await admin.get('/api/admin/users')).body.items as { id: number; email: string }[];
  const idOf = (email: string) => list.find((u) => u.email === email)!.id;
  return {
    admin,
    owner,
    renter,
    slug,
    ownerId: idOf('owner@example.com'),
    renterId: idOf('renter@example.com'),
    adminId: idOf('admin@example.com'),
  };
}

describe('admin user management', () => {
  it('only admins can see users', async () => {
    const { owner } = await setup();
    expect((await owner.get('/api/admin/users')).status).toBe(403);
    expect((await client().get('/api/admin/overview')).status).toBe(401);
  });

  it('lists users with what they are doing, and searches', async () => {
    const { admin, ownerId, renterId } = await setup();
    const list = (await admin.get('/api/admin/users')).body;
    expect(list.total).toBe(3);
    const owner = list.items.find((u: { id: number }) => u.id === ownerId);
    expect(owner).toMatchObject({ listingCount: 1, liveListingCount: 1, requestsReceived: 1 });

    const found = (await admin.get('/api/admin/users?q=ricky')).body.items;
    expect(found.map((u: { id: number }) => u.id)).toEqual([renterId]);

    const detail = (await admin.get(`/api/admin/users/${renterId}`)).body.user;
    expect(detail.requestsSentList).toHaveLength(1);
    expect(detail.requestsSentList[0].otherPartyName).toBe('Olivia Owner');
  });

  it('banning signs the user out, blocks sign-in and hides their listings; unbanning restores them', async () => {
    const { admin, owner, ownerId, slug } = await setup();
    expect((await admin.post(`/api/admin/users/${ownerId}/ban`, { reason: '' })).status).toBe(400);

    const banned = await admin.post(`/api/admin/users/${ownerId}/ban`, { reason: 'Scam reports' });
    expect(banned.status).toBe(200);
    expect(banned.body.user).toMatchObject({
      status: 'suspended',
      suspensionReason: 'Scam reports',
    });

    expect((await owner.get('/api/my/listings')).status).toBe(401);
    const login = await client().post('/api/auth/login', {
      email: 'owner@example.com',
      password: TEST_PASSWORD,
    });
    expect(login.status).toBe(403);
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(404);

    const unbanned = await admin.post(`/api/admin/users/${ownerId}/unban`);
    expect(unbanned.body.user.status).toBe('active');
    expect(unbanned.body.user.history.map((h: { type: string }) => h.type)).toEqual([
      'unban',
      'ban',
    ]);
    const again = await client().post('/api/auth/login', {
      email: 'owner@example.com',
      password: TEST_PASSWORD,
    });
    expect(again.status).toBe(200);
    expect((await client().get(`/api/listings/${slug}`)).status).toBe(200);
  });

  it("admins can't be banned", async () => {
    const { admin, adminId } = await setup();
    const res = await admin.post(`/api/admin/users/${adminId}/ban`, { reason: 'Testing' });
    expect(res.status).toBe(409);
  });

  it('admins can confirm an email address by hand', async () => {
    const { admin } = await setup();
    await registerUser('unconfirmed@example.com', 'Una Confirmed');
    const list = (await admin.get('/api/admin/users?q=unconfirmed')).body.items;
    expect(list[0].emailVerified).toBe(false);
    const res = await admin.post(`/api/admin/users/${list[0].id}/confirm-email`);
    expect(res.body.user.emailVerified).toBe(true);
  });

  it('the overview counts activity and lists recent events', async () => {
    const { admin, ownerId } = await setup();
    await admin.post(`/api/admin/users/${ownerId}/ban`, { reason: 'Scam reports' });
    const overview = (await admin.get('/api/admin/overview')).body;
    expect(overview.users).toMatchObject({ total: 3, banned: 1 });
    expect(overview.listings.active).toBe(1);
    expect(overview.requestsThisWeek).toBe(1);
    const kinds = overview.activity.map((a: { kind: string }) => a.kind);
    expect(kinds).toEqual(
      expect.arrayContaining([
        'user_joined',
        'listing_submitted',
        'request_sent',
        'listing_moderated',
        'user_moderated',
      ]),
    );
  });
});
