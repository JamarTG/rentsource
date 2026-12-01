/**
 * Grants admin rights to an existing account. Register through the website first, then run:
 *   npm run admin:promote -w backend -- someone@example.com
 * There is deliberately no API or UI for creating admins.
 */
import { eq } from 'drizzle-orm';
import { emailSchema } from '@rentsource/shared';
import { db, pool } from '../db/client.js';
import { users } from '../db/schema/index.js';

const parsed = emailSchema.safeParse(process.argv[2]);

try {
  if (!parsed.success) {
    console.error('Usage: npm run admin:promote -w backend -- <email>');
    process.exitCode = 1;
  } else {
    const [result] = await db
      .update(users)
      .set({ role: 'admin' })
      .where(eq(users.email, parsed.data));
    if (result.affectedRows === 0) {
      console.error(`No account found for ${parsed.data}. Register on the website first.`);
      process.exitCode = 1;
    } else {
      console.log(`${parsed.data} is now an admin.`);
    }
  }
} finally {
  await pool.end();
}
