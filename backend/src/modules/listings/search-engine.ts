import { eq, gte, inArray } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import { categories, listings, parishes } from '../../db/schema/index.js';
import { logger } from '../../lib/logger.js';

/**
 * Meilisearch: typo-tolerant, prefix ("gen" finds "generator") text matching over listing
 * title, category, description and parish, with synonyms ("car" finds Vehicles).
 *
 * It only answers "which listings match these words, best first". MySQL still decides what
 * is shown (visibility, filters, promotions), so a stale index can hide a result for a
 * minute but can never show a listing that isn't public. When MEILI_URL isn't set, or the
 * engine is unreachable, search falls back to MySQL full-text search.
 */

/** Words people use for the same thing. Each group is matched both ways. */
const SYNONYM_GROUPS = [
  ['car', 'vehicle', 'auto', 'motor car'],
  ['bike', 'bicycle'],
  ['motorbike', 'motorcycle', 'bike'],
  ['speaker', 'sound system', 'sound', 'pa system'],
  ['tv', 'television'],
  ['generator', 'genset', 'genny'],
  ['tent', 'marquee', 'canopy'],
  ['phone', 'cellphone', 'mobile'],
  ['laptop', 'computer', 'notebook'],
  ['camera', 'cam'],
  ['chair', 'chairs', 'seating'],
  ['table', 'tables'],
  ['ac', 'air conditioner', 'air condition'],
  ['fridge', 'refrigerator'],
  ['stroller', 'pram', 'pushchair'],
];

function synonymsMap(): Record<string, string[]> {
  const map: Record<string, Set<string>> = {};
  for (const group of SYNONYM_GROUPS) {
    for (const word of group) {
      map[word] ??= new Set();
      for (const other of group) if (other !== word) map[word]!.add(other);
    }
  }
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [k, [...v]]));
}

const INDEX_SETTINGS = {
  // Order matters: a match in the title outranks one in the category, then the description.
  searchableAttributes: ['title', 'category', 'parentCategory', 'description', 'parish'],
  displayedAttributes: ['id'],
  synonyms: synonymsMap(),
  pagination: { maxTotalHits: 1000 },
};

/** Most matches considered per search; MySQL filters and pages within these. */
const MAX_MATCHES = 1000;
const SEARCH_TIMEOUT_MS = 1500;

export const searchEngineEnabled = () => Boolean(env.MEILI_URL);

async function meili<T>(
  method: string,
  path: string,
  body?: unknown,
  timeoutMs = 10_000,
): Promise<T> {
  const response = await fetch(`${env.MEILI_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(env.MEILI_API_KEY ? { Authorization: `Bearer ${env.MEILI_API_KEY}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) {
    throw new Error(
      `Meilisearch ${method} ${path} failed: ${response.status} ${await response.text()}`,
    );
  }
  return (await response.json()) as T;
}

/** Waits for an indexing task, so callers know the change is searchable when we return. */
async function waitForTask(taskUid: number): Promise<void> {
  const deadline = Date.now() + 60_000;
  for (;;) {
    const task = await meili<{ status: string; error?: { message: string } }>(
      'GET',
      `/tasks/${taskUid}`,
    );
    if (task.status === 'succeeded') return;
    if (task.status === 'failed' || task.status === 'canceled') {
      throw new Error(`Meilisearch task ${taskUid} ${task.status}: ${task.error?.message ?? ''}`);
    }
    if (Date.now() > deadline) throw new Error(`Meilisearch task ${taskUid} timed out`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

const indexPath = () => `/indexes/${env.MEILI_INDEX}`;

let settingsApplied = false;
async function ensureIndex(): Promise<void> {
  if (settingsApplied) return;
  try {
    await meili('GET', indexPath());
  } catch {
    const { taskUid } = await meili<{ taskUid: number }>('POST', '/indexes', {
      uid: env.MEILI_INDEX,
      primaryKey: 'id',
    });
    await waitForTask(taskUid);
  }
  const { taskUid } = await meili<{ taskUid: number }>(
    'PATCH',
    `${indexPath()}/settings`,
    INDEX_SETTINGS,
  );
  await waitForTask(taskUid);
  settingsApplied = true;
}

/**
 * Listing ids matching `q`, best match first. Returns null when the engine isn't configured
 * or doesn't answer in time, so the caller can fall back to MySQL.
 */
export async function matchListingIds(q: string): Promise<number[] | null> {
  if (!searchEngineEnabled()) return null;
  try {
    const result = await meili<{ hits: { id: number }[] }>(
      'POST',
      `${indexPath()}/search`,
      { q, limit: MAX_MATCHES, attributesToRetrieve: ['id'] },
      SEARCH_TIMEOUT_MS,
    );
    return result.hits.map((hit) => hit.id);
  } catch (error) {
    logger.warn({ err: error }, 'Search engine unavailable, using MySQL full-text search');
    return null;
  }
}

const parentCategories = alias(categories, 'search_parent_categories');

async function documents(ids?: number[], changedSince?: Date) {
  const query = db
    .select({
      id: listings.id,
      title: listings.title,
      description: listings.description,
      category: categories.name,
      parentCategory: parentCategories.name,
      parish: parishes.name,
    })
    .from(listings)
    .innerJoin(categories, eq(categories.id, listings.categoryId))
    .leftJoin(parentCategories, eq(parentCategories.id, categories.parentId))
    .innerJoin(parishes, eq(parishes.id, listings.parishId));
  if (ids) return query.where(inArray(listings.id, ids));
  if (changedSince) return query.where(gte(listings.updatedAt, changedSince));
  return query;
}

async function upsert(docs: Awaited<ReturnType<typeof documents>>): Promise<void> {
  for (let i = 0; i < docs.length; i += 1000) {
    const { taskUid } = await meili<{ taskUid: number }>(
      'POST',
      `${indexPath()}/documents`,
      docs.slice(i, i + 1000),
    );
    await waitForTask(taskUid);
  }
}

/** Re-indexes listings changed in the last few minutes. Cheap; safe to run often. */
export async function syncRecentListings(windowMinutes = 10): Promise<void> {
  if (!searchEngineEnabled()) return;
  await ensureIndex();
  await upsert(await documents(undefined, new Date(Date.now() - windowMinutes * 60_000)));
}

/** Re-indexes every listing and removes ones that no longer exist. Run nightly and at start-up. */
export async function syncAllListings(): Promise<void> {
  if (!searchEngineEnabled()) return;
  await ensureIndex();
  const docs = await documents();
  await upsert(docs);

  const keep = new Set(docs.map((d) => d.id));
  const stale: number[] = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await meili<{ results: { id: number }[]; total: number }>(
      'GET',
      `${indexPath()}/documents?fields=id&limit=1000&offset=${offset}`,
    );
    stale.push(...page.results.map((r) => r.id).filter((id) => !keep.has(id)));
    if (offset + 1000 >= page.total) break;
  }
  if (stale.length) {
    const { taskUid } = await meili<{ taskUid: number }>(
      'POST',
      `${indexPath()}/documents/delete-batch`,
      stale,
    );
    await waitForTask(taskUid);
  }
  logger.info({ indexed: docs.length, removed: stale.length }, 'Search index rebuilt');
}

/** Indexes the given listings now (after an owner creates or edits one). Never throws. */
export async function indexListings(ids: number[]): Promise<void> {
  if (!searchEngineEnabled() || ids.length === 0) return;
  try {
    await ensureIndex();
    await upsert(await documents(ids));
  } catch (error) {
    // The every-minute sync job catches anything missed here.
    logger.warn({ err: error, ids }, 'Search indexing failed; the sync job will retry');
  }
}

/** Removes deleted listings from the index. Never throws; the nightly rebuild also cleans up. */
export async function removeListings(ids: number[]): Promise<void> {
  if (!searchEngineEnabled() || ids.length === 0) return;
  try {
    const { taskUid } = await meili<{ taskUid: number }>(
      'POST',
      `${indexPath()}/documents/delete-batch`,
      ids,
    );
    await waitForTask(taskUid);
  } catch (error) {
    logger.warn({ err: error, ids }, 'Search index removal failed; the nightly rebuild will retry');
  }
}

/** Test helper: empties the index. */
export async function clearSearchIndex(): Promise<void> {
  if (!searchEngineEnabled()) return;
  await ensureIndex();
  const { taskUid } = await meili<{ taskUid: number }>('DELETE', `${indexPath()}/documents`);
  await waitForTask(taskUid);
}
