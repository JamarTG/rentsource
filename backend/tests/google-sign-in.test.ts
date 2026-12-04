import { afterEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { db } from '../src/db/client.js';
import { users } from '../src/db/schema/index.js';
import { setGoogleVerifier, type GoogleProfile } from '../src/modules/auth/google.service.js';
import {
  client,
  registerUser,
  TEST_PASSWORD,
  tokenFromLatestEmail,
  useTestDatabase,
} from './helpers.js';

useTestDatabase();
afterEach(() => setGoogleVerifier(null));

/** Pretends Google vouched for this person (the real check needs Google's servers). */
function googleSays(profile: Partial<GoogleProfile> = {}) {
  setGoogleVerifier(async () => ({
    sub: 'google-123',
    email: 'gina@gmail.com',
    emailVerified: true,
    name: 'Gina Grant',
    ...profile,
  }));
}

const signIn = (c = client()) => c.post('/api/auth/google', { code: 'from-google' });

describe('Continue with Google', () => {
  it('creates a confirmed account with no password, and signs them in', async () => {
    googleSays();
    const c = client();
    const res = await signIn(c);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      email: 'gina@gmail.com',
      fullName: 'Gina Grant',
      emailVerified: true,
      hasPassword: false,
      googleLinked: true,
    });
    expect((await c.get('/api/auth/me')).body.user.email).toBe('gina@gmail.com');
    // New accounts are told apart so the app can show the welcome screen once.
    expect(res.body.isNew).toBe(true);
    expect((await signIn()).body.isNew).toBe(false);
  });

  it('links an existing email account, confirms it, and keeps the password working', async () => {
    const { user } = await registerUser('gina@gmail.com', 'Gina G');
    googleSays();
    const res = await signIn();
    expect(res.body.user).toMatchObject({
      id: user.id,
      emailVerified: true,
      hasPassword: true,
      googleLinked: true,
    });
    const login = await client().post('/api/auth/login', {
      email: 'gina@gmail.com',
      password: TEST_PASSWORD,
    });
    expect(login.status).toBe(200);
  });

  it('finds them by their Google account even if their Gmail address changed', async () => {
    googleSays();
    const first = await signIn();
    googleSays({ email: 'gina.new@gmail.com' });
    const again = await signIn();
    expect(again.body.user.id).toBe(first.body.user.id);
  });

  it("refuses an email Google hasn't confirmed", async () => {
    googleSays({ emailVerified: false });
    const res = await signIn();
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('google_email_unverified');
  });

  it('refuses suspended accounts', async () => {
    googleSays();
    await signIn();
    await db.update(users).set({ status: 'suspended' }).where(eq(users.email, 'gina@gmail.com'));
    const res = await signIn();
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('account_suspended');
  });

  it('is switched off until both the client ID and secret are set', async () => {
    expect((await client().get('/api/auth/config')).body).toEqual({ googleClientId: null });
    const res = await signIn();
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('google_off');
  });

  it('lets a Google account add a password through the reset email', async () => {
    googleSays();
    await signIn();
    await client().post('/api/auth/forgot-password', { email: 'gina@gmail.com' });
    const token = await tokenFromLatestEmail('gina@gmail.com');
    await client().post('/api/auth/reset-password', { token, password: 'a brand new password' });

    const login = await client().post('/api/auth/login', {
      email: 'gina@gmail.com',
      password: 'a brand new password',
    });
    expect(login.body.user.hasPassword).toBe(true);
  });

  it('deletes a Google-only account when they type DELETE', async () => {
    googleSays();
    const c = client();
    await signIn(c);
    expect((await c.post('/api/account/delete', {})).body.error.code).toBe('confirm_required');
    expect((await c.post('/api/account/delete', { confirm: 'delete' })).status).toBe(204);

    // Gone: signing in with Google again starts a fresh account.
    const again = await signIn();
    expect(again.body.user.fullName).toBe('Gina Grant');
    const rows = await db.select().from(users).where(eq(users.googleSub, 'google-123'));
    expect(rows).toHaveLength(1);
  });
});
