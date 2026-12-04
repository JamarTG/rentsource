import { and, asc, eq, exists, inArray, isNull, lt, lte } from 'drizzle-orm';
import { STALE_OWNER_DAYS, STALE_REMINDER_DAYS, jamaicaToday } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { listings, users } from '../../db/schema/index.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import { stillHaveItTemplate } from '../../lib/email/templates/listings.js';
import { logger } from '../../lib/logger.js';
import { issueToken } from '../auth/auth.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Listings no longer have an end date. This only tidies up very old rows that still carry one
 * (from when listings ran for 60 days), so their status stays accurate for owners and admins.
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

/**
 * "Still have your items?": one email to owners with live listings who haven't used the site
 * for a while, STALE_REMINDER_DAYS before their listings get the "May no longer be available"
 * tag. One click (no sign-in) marks them active again. Sent once per quiet spell: the marker is
 * cleared as soon as they use the site again.
 */
export async function remindQuietOwners(now = new Date()): Promise<number> {
  const quietSince = new Date(now.getTime() - (STALE_OWNER_DAYS - STALE_REMINDER_DAYS) * DAY_MS);
  const due = await db
    .select({ id: users.id, email: users.email, fullName: users.fullName })
    .from(users)
    .where(
      and(
        eq(users.status, 'active'),
        lt(users.lastActiveAt, quietSince),
        isNull(users.staleReminderSentAt),
        exists(
          db
            .select({ id: listings.id })
            .from(listings)
            .where(and(eq(listings.ownerId, users.id), eq(listings.status, 'active'))),
        ),
      ),
    )
    .limit(200);

  let sent = 0;
  for (const owner of due) {
    await db.transaction(async (tx) => {
      const [claimed] = await tx
        .update(users)
        .set({ staleReminderSentAt: now })
        .where(and(eq(users.id, owner.id), isNull(users.staleReminderSentAt)));
      if (claimed.affectedRows !== 1) return;
      const live = await tx
        .select({ title: listings.title })
        .from(listings)
        .where(and(eq(listings.ownerId, owner.id), eq(listings.status, 'active')))
        .orderBy(asc(listings.id));
      const token = await issueToken(tx, owner.id, 'keep_active');
      await queueEmail(
        tx,
        owner.email,
        'still_have_it',
        stillHaveItTemplate({
          ownerName: owner.fullName.split(' ')[0] ?? owner.fullName,
          titles: live.map((l) => l.title),
          keepUrl: `${env.APP_URL}/keep-listings-up?token=${token}`,
          manageUrl: `${env.APP_URL}/my/listings`,
        }),
      );
      sent++;
    });
  }
  if (sent > 0) {
    logger.info({ count: sent }, 'Queued "still have it?" reminders');
    kickOutbox();
  }
  return sent;
}

/**
 * "Available from 6 April": on that day the item switches to "Ask owner about dates", never
 * straight to "Available", since only the owner can say it's really free.
 */
export async function reopenListingsOnReturnDate(today = jamaicaToday()): Promise<number> {
  const [result] = await db
    .update(listings)
    .set({
      availabilityStatus: 'check_with_owner',
      availableFrom: null,
      availabilityUpdatedAt: new Date(),
    })
    .where(and(eq(listings.availabilityStatus, 'unavailable'), lte(listings.availableFrom, today)));
  if (result.affectedRows > 0)
    logger.info({ count: result.affectedRows }, 'Listings past their return date');
  return result.affectedRows;
}
