import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { env } from '../src/config/env.js';
import { db } from '../src/db/client.js';
import { users } from '../src/db/schema/index.js';
import { ensureEnvAdmin } from '../src/modules/admin/admin-account.js';
import { client, registerUser, useTestDatabase } from './helpers.js';

useTestDatabase();

const login = (email: string, password: string) =>
  client().post('/api/auth/login', { email, password });

describe('admin account from the environment', () => {
  it('creates a verified admin that can sign in and reach admin pages', async () => {
    env.ADMIN_EMAIL = 'admin@rentsource.local';
    env.ADMIN_PASSWORD = 'a-long-admin-password';
    await ensureEnvAdmin();

    const c = client();
    expect(
      (
        await c.post('/api/auth/login', {
          email: 'admin@rentsource.local',
          password: 'a-long-admin-password',
        })
      ).status,
    ).toBe(200);
    expect((await c.get('/api/admin/listings')).status).toBe(200);
  });

  it('promotes an existing account and resets its password to the configured one', async () => {
    await registerUser('boss@example.com', 'Boss Person');
    env.ADMIN_EMAIL = 'boss@example.com';
    env.ADMIN_PASSWORD = 'new-admin-password-123';
    await ensureEnvAdmin();
    await ensureEnvAdmin();

    const [row] = await db.select().from(users).where(eq(users.email, 'boss@example.com'));
    expect(row).toMatchObject({ role: 'admin', status: 'active' });
    expect(row!.emailVerifiedAt).not.toBeNull();
    expect((await login('boss@example.com', 'new-admin-password-123')).status).toBe(200);
  });
});
