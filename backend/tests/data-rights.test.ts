import { beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { seedReferenceData } from '../src/db/seed/index.js';
import { db } from '../src/db/client.js';
import { listingPhotos, listings, orders, users } from '../src/db/schema/index.js';
import { DELETED_MESSAGE_BODY } from '../src/modules/account/data-rights.service.js';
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

async function ownerRenterAndChat() {
  const { client: owner } = await registerVerifiedUser();
  const { client: admin } = await registerAdmin();
  const listing = await createLiveListing(owner, admin);
  const { client: renter, user: renterUser } = await registerVerifiedUser(
    'renter@example.com',
    'Rita Renter',
  );
  const chat = await renter.post(`/api/listings/${listing.slug}/conversations`, {
    body: 'Is it free on Saturday?',
  });
  expect(chat.status).toBe(201);
  await renter.put(`/api/my/favourites/${listing.id}`);
  return { owner, admin, renter, renterUser, listing };
}

describe('data export', () => {
  it('downloads everything held about the user as a JSON file', async () => {
    const { renter, listing } = await ownerRenterAndChat();

    const res = await renter.get('/api/account/export');
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="?rentsource-data-/);
    const data = JSON.parse(res.text);
    expect(data.account).toMatchObject({ email: 'renter@example.com', fullName: 'Rita Renter' });
    expect(data.account.termsAcceptedAt).toBeTruthy();
    expect(data.savedListings.map((s: { listingId: number }) => s.listingId)).toEqual([listing.id]);
    expect(data.conversations[0].messages[0]).toMatchObject({
      from: 'you',
      body: 'Is it free on Saturday?',
    });
    expect(data.account).not.toHaveProperty('passwordHash');
  });

  it('needs a signed-in user', async () => {
    expect((await client().get('/api/account/export')).status).toBe(401);
  });
});

describe('account deletion', () => {
  it('refuses the wrong password and changes nothing', async () => {
    const { client: c } = await registerVerifiedUser();
    const res = await c.post('/api/account/delete', { password: 'not my password' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('wrong_password');
    expect((await c.get('/api/auth/me')).body.user.email).toBe('owner@example.com');
  });

  it('erases the account, signs out and blocks signing in again', async () => {
    const { renter, renterUser } = await ownerRenterAndChat();

    expect((await renter.post('/api/account/delete', { password: TEST_PASSWORD })).status).toBe(
      204,
    );
    expect((await renter.get('/api/auth/me')).body.user).toBeNull();

    const [row] = await db.select().from(users).where(eq(users.id, renterUser.id));
    expect(row).toMatchObject({ fullName: 'Deleted user', phone: null, status: 'deleted' });
    expect(row?.email).not.toContain('renter@example.com');
    expect(row?.deletedAt).toBeInstanceOf(Date);

    const login = await client().post('/api/auth/login', {
      email: 'renter@example.com',
      password: TEST_PASSWORD,
    });
    expect(login.status).toBe(401);
  });

  it("replaces their messages in the other person's chat and stops new ones", async () => {
    const { owner, renter } = await ownerRenterAndChat();
    await renter.post('/api/account/delete', { password: TEST_PASSWORD });

    const [conversation] = (await owner.get('/api/my/conversations')).body.items;
    expect(conversation.otherParty.available).toBe(false);
    expect(conversation.otherParty.name).toBe('Deleted user');
    const thread = (await owner.get(`/api/my/conversations/${conversation.id}`)).body;
    expect(thread.messages.every((m: { body: string }) => m.body === DELETED_MESSAGE_BODY)).toBe(
      true,
    );

    const reply = await owner.post(`/api/my/conversations/${conversation.id}/messages`, {
      body: 'Hello?',
    });
    expect(reply.status).toBe(409);
  });

  it('deletes listings that were never paid for, with their photos', async () => {
    const { owner, listing } = await ownerRenterAndChat();
    await owner.post('/api/account/delete', { password: TEST_PASSWORD });

    expect(await db.select().from(listings).where(eq(listings.id, listing.id))).toHaveLength(0);
    expect(
      await db.select().from(listingPhotos).where(eq(listingPhotos.listingId, listing.id)),
    ).toHaveLength(0);
    expect((await client().get(`/api/listings/${listing.slug}`)).status).toBe(404);
  });

  it('keeps paid listings for the payment records, emptied and hidden', async () => {
    const { owner, listing } = await ownerRenterAndChat();
    const [ownerRow] = await db.select().from(users).where(eq(users.email, 'owner@example.com'));
    await db.insert(orders).values({
      userId: ownerRow!.id,
      listingId: listing.id,
      status: 'paid',
      totalCents: 150000,
      paidAt: new Date(),
    });

    await owner.post('/api/account/delete', { password: TEST_PASSWORD });

    const [kept] = await db.select().from(listings).where(eq(listings.id, listing.id));
    expect(kept).toMatchObject({ status: 'expired', description: '' });
    expect(
      await db.select().from(listingPhotos).where(eq(listingPhotos.listingId, listing.id)),
    ).toHaveLength(0);
    expect(await db.select().from(orders).where(eq(orders.listingId, listing.id))).toHaveLength(1);
    expect((await client().get(`/api/listings/${listing.slug}`)).status).toBe(404);
  });

  it('is not available to admin accounts', async () => {
    const { client: admin } = await registerAdmin();
    const res = await admin.post('/api/account/delete', { password: TEST_PASSWORD });
    expect(res.status).toBe(403);
  });

  it('leaves deleted accounts out of the admin user list unless asked for', async () => {
    const { admin, renter } = await ownerRenterAndChat();
    await renter.post('/api/account/delete', { password: TEST_PASSWORD });

    const everyone = (await admin.get('/api/admin/users')).body.items;
    expect(everyone.map((u: { fullName: string }) => u.fullName)).not.toContain('Deleted user');
    const deleted = (await admin.get('/api/admin/users?status=deleted')).body.items;
    expect(deleted).toHaveLength(1);
  });
});
