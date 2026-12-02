import { and, eq, gt, isNotNull, isNull, lte, or } from 'drizzle-orm';
import type { OwnerResponse, ReplyTime } from '@rentsource/shared';
import { db, type DbOrTx } from '../../db/client.js';
import { enquiries } from '../../db/schema/index.js';

const HOUR_MS = 60 * 60 * 1000;
/** Only recent behaviour counts: owners who improve aren't stuck with an old record. */
const WINDOW_DAYS = 180;
/** A request this new with no reply isn't held against the owner yet. */
const GRACE_HOURS = 48;
/** Below this many requests, a rate says more about luck than about the owner. */
export const MIN_REQUESTS = 3;

/**
 * Records the owner's first visible response to a renter's open requests for a listing:
 * a chat message or a status change. Later responses keep the first time.
 */
export async function markOwnerResponded(
  tx: DbOrTx,
  where: { ownerId: number } & ({ enquiryId: number } | { listingId: number; renterId: number }),
  at = new Date(),
): Promise<void> {
  await tx
    .update(enquiries)
    .set({ ownerRespondedAt: at })
    .where(
      and(
        eq(enquiries.ownerId, where.ownerId),
        'enquiryId' in where
          ? eq(enquiries.id, where.enquiryId)
          : and(eq(enquiries.listingId, where.listingId), eq(enquiries.renterId, where.renterId)),
        isNull(enquiries.ownerRespondedAt),
        lte(enquiries.createdAt, at),
      ),
    );
}

function replyTime(hours: number): ReplyTime {
  if (hours <= 1) return 'hour';
  if (hours <= 6) return 'hours';
  if (hours <= 24) return 'day';
  return 'days';
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * How reliably and how quickly an owner answers rental requests, from requests in the last
 * WINDOW_DAYS. Null until there are MIN_REQUESTS that count.
 */
export async function ownerResponse(
  ownerId: number,
  now = new Date(),
): Promise<OwnerResponse | null> {
  const since = new Date(now.getTime() - WINDOW_DAYS * 24 * HOUR_MS);
  const graceCutoff = new Date(now.getTime() - GRACE_HOURS * HOUR_MS);
  const rows = await db
    .select({ createdAt: enquiries.createdAt, respondedAt: enquiries.ownerRespondedAt })
    .from(enquiries)
    .where(
      and(
        eq(enquiries.ownerId, ownerId),
        gt(enquiries.createdAt, since),
        // Unanswered requests count once the grace period is over; answered ones always do.
        or(lte(enquiries.createdAt, graceCutoff), isNotNull(enquiries.ownerRespondedAt)),
      ),
    );
  if (rows.length < MIN_REQUESTS) return null;

  const delays = rows
    .filter((r) => r.respondedAt !== null)
    .map((r) => Math.max(0, r.respondedAt!.getTime() - r.createdAt.getTime()) / HOUR_MS);
  return {
    rate: Math.round((delays.length / rows.length) * 100),
    replyTime: delays.length ? replyTime(median(delays)) : null,
  };
}
