import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/client.js';
import { users } from '../src/db/schema/index.js';
import {
  app,
  client,
  registerUser,
  sentEmails,
  TEST_PASSWORD,
  tokenFromLatestEmail,
  useTestDatabase,
} from './helpers.js';
import { processOutbox } from '../src/lib/email/outbox.js';

useTestDatabase();

describe('registration', () => {
  it('creates an account, signs the user in and sends a verification email', async () => {
    const { client: c, user } = await registerUser('New.Person@Example.com', 'New Person');

    expect(user).toMatchObject({
      email: 'new.person@example.com',
      fullName: 'New Person',
      emailVerified: false,
    });
    expect(user).not.toHaveProperty('passwordHash');

    const me = await c.get('/api/auth/me');
    expect(me.body.user.email).toBe('new.person@example.com');

    await processOutbox();
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.subject).toMatch(/confirm your email/i);
  });

  it('stores a hashed password, never the plain text', async () => {
    await registerUser();
    const [row] = await db.select().from(users).where(eq(users.email, 'owner@example.com'));
    expect(row?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row?.passwordHash).not.toContain(TEST_PASSWORD);
  });

  it('rejects a duplicate email regardless of case', async () => {
    await registerUser('dup@example.com');
    const res = await client().post('/api/auth/register', {
      email: 'DUP@example.com',
      fullName: 'Someone',
      password: TEST_PASSWORD,
      acceptTerms: true,
    });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('email_taken');
  });

  it('returns field errors for invalid input', async () => {
    const res = await client().post('/api/auth/register', {
      email: 'nope',
      fullName: '',
      password: 'short',
    });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fieldErrors).sort()).toEqual([
      'acceptTerms',
      'email',
      'fullName',
      'password',
    ]);
  });

  it('records when the user agreed to the terms', async () => {
    await registerUser('consent@example.com');
    const [row] = await db.select().from(users).where(eq(users.email, 'consent@example.com'));
    expect(row?.termsAcceptedAt).toBeInstanceOf(Date);
  });
});

describe('login and logout', () => {
  it('logs in with correct credentials and logs out', async () => {
    await registerUser();
    const c = client();
    const login = await c.post('/api/auth/login', {
      email: 'owner@example.com',
      password: TEST_PASSWORD,
    });
    expect(login.status).toBe(200);
    expect(login.headers['set-cookie']?.[0]).toMatch(/HttpOnly/);
    expect(login.headers['set-cookie']?.[0]).toMatch(/SameSite=Lax/);

    expect((await c.get('/api/auth/me')).body.user).not.toBeNull();
    expect((await c.post('/api/auth/logout')).status).toBe(204);
    expect((await c.get('/api/auth/me')).body.user).toBeNull();
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await registerUser();
    const wrongPassword = await client().post('/api/auth/login', {
      email: 'owner@example.com',
      password: 'wrong password here',
    });
    const unknownEmail = await client().post('/api/auth/login', {
      email: 'nobody@example.com',
      password: TEST_PASSWORD,
    });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('blocks suspended accounts and ends their existing sessions', async () => {
    const { client: c } = await registerUser();
    await db.update(users).set({ status: 'suspended' }).where(eq(users.email, 'owner@example.com'));

    expect((await c.get('/api/auth/me')).body.user).toBeNull();
    const login = await client().post('/api/auth/login', {
      email: 'owner@example.com',
      password: TEST_PASSWORD,
    });
    expect(login.status).toBe(403);
    expect(login.body.error.code).toBe('account_suspended');
  });
});

describe('email verification', () => {
  it('verifies the email with the emailed token, which works only once', async () => {
    const { client: c } = await registerUser();
    const token = await tokenFromLatestEmail('owner@example.com');

    expect((await client().post('/api/auth/verify-email', { token })).status).toBe(204);
    expect((await c.get('/api/auth/me')).body.user.emailVerified).toBe(true);

    const reuse = await client().post('/api/auth/verify-email', { token });
    expect(reuse.status).toBe(400);
    expect(reuse.body.error.code).toBe('invalid_token');
  });

  it('invalidates the previous link when a new one is requested', async () => {
    const { client: c } = await registerUser();
    const first = await tokenFromLatestEmail('owner@example.com');
    expect((await c.post('/api/auth/resend-verification')).status).toBe(204);
    const second = await tokenFromLatestEmail('owner@example.com');

    expect((await client().post('/api/auth/verify-email', { token: first })).status).toBe(400);
    expect((await client().post('/api/auth/verify-email', { token: second })).status).toBe(204);
  });
});

describe('password reset', () => {
  it('resets the password, signs out all sessions and accepts the new password', async () => {
    const { client: existingSession } = await registerUser();
    expect(
      (await client().post('/api/auth/forgot-password', { email: 'owner@example.com' })).status,
    ).toBe(204);
    const token = await tokenFromLatestEmail('owner@example.com');

    const reset = await client().post('/api/auth/reset-password', {
      token,
      password: 'a brand new password',
    });
    expect(reset.status).toBe(204);

    expect((await existingSession.get('/api/auth/me')).body.user).toBeNull();
    const oldLogin = await client().post('/api/auth/login', {
      email: 'owner@example.com',
      password: TEST_PASSWORD,
    });
    expect(oldLogin.status).toBe(401);
    const newLogin = await client().post('/api/auth/login', {
      email: 'owner@example.com',
      password: 'a brand new password',
    });
    expect(newLogin.status).toBe(200);
  });

  it('does not reveal whether an email is registered', async () => {
    const res = await client().post('/api/auth/forgot-password', { email: 'nobody@example.com' });
    expect(res.status).toBe(204);
    await processOutbox();
    expect(sentEmails).toHaveLength(0);
  });
});

describe('account', () => {
  it('requires login', async () => {
    const res = await client().patch('/api/account', { fullName: 'X Y', phone: '' });
    expect(res.status).toBe(401);
  });

  it('updates the profile', async () => {
    const { client: c } = await registerUser();
    const res = await c.patch('/api/account', {
      fullName: 'Updated Name',
      phone: '+1 876 555 1234',
    });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ fullName: 'Updated Name', phone: '+1 876 555 1234' });
  });

  it('changes the password only with the correct current password and keeps this session', async () => {
    const { client: c } = await registerUser();
    const other = client();
    await other.post('/api/auth/login', { email: 'owner@example.com', password: TEST_PASSWORD });

    const wrong = await c.post('/api/account/password', {
      currentPassword: 'nope',
      newPassword: 'another new password',
    });
    expect(wrong.status).toBe(400);

    const ok = await c.post('/api/account/password', {
      currentPassword: TEST_PASSWORD,
      newPassword: 'another new password',
    });
    expect(ok.status).toBe(204);
    expect((await c.get('/api/auth/me')).body.user).not.toBeNull();
    expect((await other.get('/api/auth/me')).body.user).toBeNull();
  });
});

describe('CSRF protection', () => {
  it('rejects state-changing requests from another origin', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil.example')
      .send({ email: 'owner@example.com', password: TEST_PASSWORD });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('bad_origin');
  });

  it('rejects state-changing requests with no origin', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(403);
  });
});
