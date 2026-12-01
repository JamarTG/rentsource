import { and, eq, gt, inArray, isNull, lte } from 'drizzle-orm';
import { EXPIRY_REMINDER_DAYS } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { listings, users } from '../../db/schema/index.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import { listingExpiringTemplate } from '../../lib/email/templates/listings.js';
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

export async function remindExpiringListings(): Promise<number> {
  const now = new Date();
  const soon = new Date(now.getTime() + EXPIRY_REMINDER_DAYS * 24 * 60 * 60 * 1000);
  const due = await db
    .select({ listing: listings, email: users.email, fullName: users.fullName })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(
      and(
        eq(listings.status, 'active'),
        eq(users.status, 'active'),
        isNull(listings.expiryReminderSentAt),
        gt(listings.expiresAt, now),
        lte(listings.expiresAt, soon),
      ),
    )
    .limit(200);

  let sent = 0;
  for (const { listing, email, fullName } of due) {
    await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(listings)
        .set({ expiryReminderSentAt: now })
        .where(and(eq(listings.id, listing.id), isNull(listings.expiryReminderSentAt)));
      if (claimed.affectedRows !== 1) return;
      await queueEmail(
        tx,
        email,
        'listing_expiring',
        listingExpiringTemplate({
          ownerName: fullName.split(' ')[0] ?? fullName,
          title: listing.title,
          url: `${env.APP_URL}/my/listings/${listing.id}/checkout`,
          expiresAt: listing.expiresAt!,
        }),
      );
      sent++;
    });
  }
  if (sent > 0) {
    logger.info({ count: sent }, 'Queued expiry reminders');
    kickOutbox();
  }
  return sent;
}
