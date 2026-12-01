import { and, asc, count, eq, isNotNull, lte } from 'drizzle-orm';
import {
  formatJMD,
  MAX_SAVED_SEARCHES,
  PRICE_PERIOD_LABELS,
  type SavedSearch,
  type SavedSearchQuery,
} from '@rentsource/shared';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import {
  categories,
  parishes,
  savedSearches,
  users,
  type SavedSearchRow,
  type User,
} from '../../db/schema/index.js';
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import { savedSearchAlertTemplate } from '../../lib/email/templates/saved-searches.js';
import { logger } from '../../lib/logger.js';
import { newMatchingListings } from '../listings/listings.public.js';

const ALERT_BATCH = 500;

function clean(query: SavedSearchQuery): SavedSearchQuery {
  const entries = Object.entries(query).filter(([, v]) => v !== undefined && v !== '');
  return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b))) as SavedSearchQuery;
}

export function toParams(query: SavedSearchQuery): Record<string, string> {
  return Object.fromEntries(Object.entries(clean(query)).map(([k, v]) => [k, String(v)]));
}

export function resultsUrl(query: SavedSearchQuery): string {
  return `${env.APP_URL}/?${new URLSearchParams(toParams(query))}`;
}

async function labelFor(query: SavedSearchQuery): Promise<string> {
  const [category, parish] = await Promise.all([
    query.category
      ? db
          .select({ name: categories.name })
          .from(categories)
          .where(eq(categories.slug, query.category))
      : Promise.resolve([]),
    query.parish
      ? db.select({ name: parishes.name }).from(parishes).where(eq(parishes.slug, query.parish))
      : Promise.resolve([]),
  ]);
  const parts: string[] = [];
  if (query.q) parts.push(`"${query.q}"`);
  if (category[0]) parts.push(category[0].name);
  if (parish[0]) parts.push(parish[0].name);
  const min = query.minPrice !== undefined ? formatJMD(query.minPrice * 100) : null;
  const max = query.maxPrice !== undefined ? formatJMD(query.maxPrice * 100) : null;
  if (min && max) parts.push(`${min} to ${max}`);
  else if (max) parts.push(`Under ${max}`);
  else if (min) parts.push(`Over ${min}`);
  if (query.period) parts.push(PRICE_PERIOD_LABELS[query.period]);
  if (query.available) parts.push('Available now');
  if (query.delivery) parts.push(query.delivery === 'free' ? 'Free delivery' : 'Delivery');
  if (query.pickup) parts.push('Pick up / meet up');
  if (query.new) parts.push('New listings');
  return parts.join(' · ');
}

async function toSavedSearch(row: SavedSearchRow): Promise<SavedSearch> {
  return {
    id: row.id,
    label: await labelFor(row.query),
    query: toParams(row.query),
    emailAlerts: row.emailAlerts,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listSavedSearches(user: User): Promise<SavedSearch[]> {
  const rows = await db
    .select()
    .from(savedSearches)
    .where(eq(savedSearches.userId, user.id))
    .orderBy(asc(savedSearches.createdAt));
  return Promise.all(rows.map(toSavedSearch));
}

export async function saveSearch(
  user: User,
  rawQuery: SavedSearchQuery,
  emailAlerts: boolean,
): Promise<SavedSearch> {
  const query = clean(rawQuery);
  if (Object.keys(query).length === 0) {
    throw badRequest('Search for something or pick a filter first.', 'empty_search');
  }
  const queryKey = JSON.stringify(query);
  const [existing] = await db
    .select()
    .from(savedSearches)
    .where(and(eq(savedSearches.userId, user.id), eq(savedSearches.queryKey, queryKey)));
  if (existing) return toSavedSearch(existing);

  const [totals] = await db
    .select({ n: count() })
    .from(savedSearches)
    .where(eq(savedSearches.userId, user.id));
  if ((totals?.n ?? 0) >= MAX_SAVED_SEARCHES) {
    throw conflict(
      `You can save up to ${MAX_SAVED_SEARCHES} searches. Delete one to save another.`,
      'too_many_saved_searches',
    );
  }
  const [created] = await db
    .insert(savedSearches)
    .values({ userId: user.id, queryKey, query, emailAlerts, lastAlertedAt: new Date() })
    .$returningId();
  const [row] = await db.select().from(savedSearches).where(eq(savedSearches.id, created!.id));
  return toSavedSearch(row!);
}

async function ownSavedSearch(user: User, id: number): Promise<SavedSearchRow> {
  const [row] = await db
    .select()
    .from(savedSearches)
    .where(and(eq(savedSearches.id, id), eq(savedSearches.userId, user.id)));
  if (!row) throw notFound('Saved search not found.');
  return row;
}

export async function updateSavedSearch(
  user: User,
  id: number,
  emailAlerts: boolean,
): Promise<SavedSearch> {
  await ownSavedSearch(user, id);
  await db
    .update(savedSearches)
    .set({ emailAlerts, ...(emailAlerts ? { lastAlertedAt: new Date() } : {}) })
    .where(eq(savedSearches.id, id));
  return toSavedSearch(await ownSavedSearch(user, id));
}

export async function deleteSavedSearch(user: User, id: number): Promise<void> {
  await ownSavedSearch(user, id);
  await db.delete(savedSearches).where(eq(savedSearches.id, id));
}

export async function sendSavedSearchAlerts(): Promise<number> {
  const due = await db
    .select({ search: savedSearches, email: users.email, fullName: users.fullName })
    .from(savedSearches)
    .innerJoin(users, eq(users.id, savedSearches.userId))
    .where(
      and(
        eq(savedSearches.emailAlerts, true),
        eq(users.status, 'active'),
        isNotNull(users.emailVerifiedAt),
        lte(savedSearches.lastAlertedAt, new Date()),
      ),
    )
    .orderBy(asc(savedSearches.lastAlertedAt))
    .limit(ALERT_BATCH);

  let sent = 0;
  for (const { search, email, fullName } of due) {
    try {
      const checkedAt = new Date();
      const matches = await newMatchingListings(search.query, search.lastAlertedAt);
      await db.transaction(async (tx) => {
        await tx
          .update(savedSearches)
          .set({ lastAlertedAt: checkedAt })
          .where(eq(savedSearches.id, search.id));
        if (matches.total === 0) return;
        await queueEmail(
          tx,
          email,
          'saved_search_alert',
          savedSearchAlertTemplate({
            name: fullName.split(' ')[0] ?? fullName,
            label: await labelFor(search.query),
            total: matches.total,
            listings: matches.items.map((l) => ({
              title: l.title,
              price: `${formatJMD(l.priceCents)} ${PRICE_PERIOD_LABELS[l.pricePeriod]}`,
              place: l.parish.name,
              url: `${env.APP_URL}/listings/${l.slug}`,
            })),
            resultsUrl: resultsUrl(search.query),
            manageUrl: env.APP_URL,
          }),
        );
        sent++;
      });
    } catch (error) {
      logger.error({ err: error, savedSearchId: search.id }, 'Saved search alert failed');
    }
  }
  if (sent > 0) {
    logger.info({ count: sent }, 'Sent saved search alerts');
    kickOutbox();
  }
  return sent;
}
