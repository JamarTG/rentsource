import cron, { type ScheduledTask } from 'node-cron';
import { logger } from '../lib/logger.js';
import { processOutbox } from '../lib/email/outbox.js';
import { expireListings, remindExpiringListings } from '../modules/listings/listings.jobs.js';
import { deleteExpiredSessions } from '../modules/auth/session.service.js';
import { emailUnreadMessages } from '../modules/messages/messages.service.js';
import { sendSavedSearchAlerts } from '../modules/saved-searches/saved-searches.service.js';

interface JobDefinition {
  name: string;
  schedule: string;
  run: () => Promise<unknown>;
}

const jobs: JobDefinition[] = [
  { name: 'email-outbox', schedule: '* * * * *', run: processOutbox },
  { name: 'expire-listings', schedule: '*/5 * * * *', run: expireListings },
  { name: 'remind-expiring-listings', schedule: '17 * * * *', run: remindExpiringListings },
  { name: 'email-unread-messages', schedule: '* * * * *', run: emailUnreadMessages },
  { name: 'saved-search-alerts', schedule: '*/30 * * * *', run: sendSavedSearchAlerts },
  { name: 'cleanup-sessions', schedule: '17 3 * * *', run: deleteExpiredSessions },
];

export function startJobs(): ScheduledTask[] {
  return jobs.map((job) =>
    cron.schedule(
      job.schedule,
      async () => {
        try {
          await job.run();
        } catch (error) {
          logger.error({ err: error, job: job.name }, 'Scheduled job failed');
        }
      },
      { name: job.name, noOverlap: true },
    ),
  );
}
