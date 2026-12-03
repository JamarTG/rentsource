import { eq } from 'drizzle-orm';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/index.js';
import { logger } from '../../lib/logger.js';
import { hashPassword, verifyPassword } from '../auth/password.js';

export async function ensureEnvAdmin(): Promise<void> {
  const email = env.ADMIN_EMAIL;
  const password = env.ADMIN_PASSWORD;
  if (!email || !password) return;

  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (!existing) {
    await db.insert(users).values({
      email,
      passwordHash: await hashPassword(password),
      fullName: 'JARentSource Admin',
      role: 'admin',
      status: 'active',
      emailVerifiedAt: new Date(),
    });
    logger.info({ email }, 'Created admin account from ADMIN_EMAIL');
    return;
  }

  const passwordMatches = await verifyPassword(existing.passwordHash, password);
  await db
    .update(users)
    .set({
      role: 'admin',
      status: 'active',
      emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
      ...(passwordMatches ? {} : { passwordHash: await hashPassword(password) }),
    })
    .where(eq(users.id, existing.id));
  if (!passwordMatches || existing.role !== 'admin') {
    logger.info({ email }, 'Updated admin account from ADMIN_EMAIL');
  }
}
