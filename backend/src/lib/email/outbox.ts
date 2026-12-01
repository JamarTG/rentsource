import { and, asc, eq, lt, lte } from 'drizzle-orm';
import { db, type DbOrTx } from '../../db/client.js';
import { emailOutbox } from '../../db/schema/index.js';
import { logger } from '../logger.js';
import { getMailer } from './mailer.js';
import type { RenderedEmail } from './layout.js';

const MAX_ATTEMPTS = 6;
const BATCH_SIZE = 20;
/** Rows stuck in "sending" this long (e.g. after a crash) are retried. */
const STALE_SENDING_MS = 10 * 60 * 1000;

/**
 * Queues an email. Pass the transaction handle when the email belongs to a DB change,
 * so the email is only sent if that change commits.
 */
export async function queueEmail(
  dbOrTx: DbOrTx,
  to: string,
  template: string,
  email: RenderedEmail,
  options: { replyTo?: string } = {},
): Promise<void> {
  await dbOrTx
    .insert(emailOutbox)
    .values({ toAddress: to, replyTo: options.replyTo ?? null, template, ...email });
}

function backoffDelayMs(attempts: number): number {
  return Math.min(2 ** attempts, 120) * 60 * 1000; // 2, 4, 8 ... up to 120 minutes
}

/** Runs are chained so overlapping calls wait their turn instead of being skipped. */
let queue: Promise<number> = Promise.resolve(0);

/**
 * Delivers pending emails. Calls within this process run one after another, so an email
 * queued during a run is picked up by the next one. Safe across processes via SKIP LOCKED.
 */
export function processOutbox(): Promise<number> {
  queue = queue.catch(() => 0).then(deliverBatch);
  return queue;
}

async function deliverBatch(): Promise<number> {
  await db
    .update(emailOutbox)
    .set({ status: 'pending' })
    .where(
      and(
        eq(emailOutbox.status, 'sending'),
        lt(emailOutbox.updatedAt, new Date(Date.now() - STALE_SENDING_MS)),
      ),
    );

  const batch = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(emailOutbox)
      .where(and(eq(emailOutbox.status, 'pending'), lte(emailOutbox.nextAttemptAt, new Date())))
      .orderBy(asc(emailOutbox.id))
      .limit(BATCH_SIZE)
      .for('update', { skipLocked: true });
    for (const row of rows) {
      await tx.update(emailOutbox).set({ status: 'sending' }).where(eq(emailOutbox.id, row.id));
    }
    return rows;
  });

  for (const row of batch) {
    try {
      await getMailer().send({
        to: row.toAddress,
        subject: row.subject,
        html: row.html,
        text: row.text,
        replyTo: row.replyTo,
      });
      await db
        .update(emailOutbox)
        .set({ status: 'sent', sentAt: new Date(), attempts: row.attempts + 1, lastError: null })
        .where(eq(emailOutbox.id, row.id));
    } catch (error) {
      const attempts = row.attempts + 1;
      const giveUp = attempts >= MAX_ATTEMPTS;
      logger.warn({ err: error, emailId: row.id, attempts }, 'Email delivery failed');
      await db
        .update(emailOutbox)
        .set({
          status: giveUp ? 'failed' : 'pending',
          attempts,
          lastError: String(error instanceof Error ? error.message : error).slice(0, 1000),
          nextAttemptAt: new Date(Date.now() + backoffDelayMs(attempts)),
        })
        .where(eq(emailOutbox.id, row.id));
    }
  }
  return batch.length;
}

/** Fire-and-forget delivery attempt right after a request queues email. The job is the safety net. */
export function kickOutbox(): void {
  processOutbox().catch((error) => logger.error({ err: error }, 'Outbox processing failed'));
}
