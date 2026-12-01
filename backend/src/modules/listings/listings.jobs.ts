import { and, inArray, lte } from 'drizzle-orm';
import { db } from '../../db/client.js';
import { listings } from '../../db/schema/index.js';
import { logger } from '../../lib/logger.js';

/**
 * Marks listings whose paid period has ended as expired. Public queries already hide them
 * (they check `expires_at > now`), so this job keeps statuses accurate for owners and admins.
 */
export async function expireListings(): Promise<number> {
  const [result] = await db
    .update(listings)
    .set({ status: 'expired' })
    .where(
      and(inArray(listings.status, ['active', 'paused']), lte(listings.expiresAt, new Date())),
    );
  if (result.affectedRows > 0) logger.info({ count: result.affectedRows }, 'Expired listings');
  return result.affectedRows;
}
