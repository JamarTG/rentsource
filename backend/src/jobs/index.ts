import cron, { type ScheduledTask } from 'node-cron';
import { logger } from '../lib/logger.js';
import { processOutbox } from '../lib/email/outbox.js';
import {
  expireListings,
  remindQuietOwners,
  reopenListingsOnReturnDate,
} from '../modules/listings/listings.jobs.js';
import { deleteExpiredSessions } from '../modules/auth/session.service.js';
import { emailUnreadMessages, purgeDeletedMessages } from '../modules/messages/messages.service.js';
import { sendSavedSearchAlerts } from '../modules/saved-searches/saved-searches.service.js';
import { syncAllListings, syncRecentListings } from '../modules/listings/search-engine.js';
import { sendWantedDigests } from '../modules/wanted/wanted.service.js';

interface JobDefinition {
  name: string;
  schedule: string;
  run: () => Promise<unknown>;
  /** Defaults to the server's time zone. */
  timezone?: string;
}

const jobs: JobDefinition[] = [
  { name: 'email-outbox', schedule: '* * * * *', run: processOutbox },
  { name: 'expire-listings', schedule: '17 * * * *', run: expireListings },
  // "Still have your items?" to owners who've been away a while; daytime in Jamaica.
  {
    name: 'remind-quiet-owners',
    schedule: '0 10 * * *',
    run: () => remindQuietOwners(),
    timezone: 'America/Jamaica',
  },
  // Just after midnight in Jamaica: items whose "available from" day has come.
  {
    name: 'reopen-on-return-date',
    schedule: '5 0 * * *',
    run: () => reopenListingsOnReturnDate(),
    timezone: 'America/Jamaica',
  },
  { name: 'email-unread-messages', schedule: '* * * * *', run: emailUnreadMessages },
  { name: 'saved-search-alerts', schedule: '*/30 * * * *', run: sendSavedSearchAlerts },
  { name: 'purge-deleted-messages', schedule: '27 3 * * *', run: purgeDeletedMessages },
  { name: 'cleanup-sessions', schedule: '17 3 * * *', run: deleteExpiredSessions },
  // Search index: catch up on recent edits every minute, rebuild fully every night.
  { name: 'search-index-sync', schedule: '* * * * *', run: () => syncRecentListings() },
  { name: 'search-index-rebuild', schedule: '37 3 * * *', run: syncAllListings },
  // One "people want what you rent" email per owner per day, early evening in Jamaica.
  {
    name: 'wanted-digests',
    schedule: '0 18 * * *',
    run: () => sendWantedDigests(),
    timezone: 'America/Jamaica',
  },
];

export function startJobs(): ScheduledTask[] {
  // Rebuild the search index at start-up so a new or empty search engine is filled at once.
  syncAllListings().catch((error) =>
    logger.error({ err: error }, 'Initial search index rebuild failed'),
  );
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
      { name: job.name, noOverlap: true, timezone: job.timezone },
    ),
  );
}
