import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import {
  FEATURED_STRIP_SIZE,
  NEW_LISTING_DAYS,
  SEARCH_PAGE_SIZE,
  STALE_OWNER_DAYS,
  type ListingDetail,
  type ListingSearchParams,
  type ListingSearchResults,
  type ListingSummary,
  type Paginated,
  type SearchSort,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import {
  categories,
  favourites,
  listings,
  parishes,
  users,
  type Listing,
  type User,
} from '../../db/schema/index.js';
import { categoryGroupIds, categoryIdsForSlug } from '../catalog/catalog.service.js';
import { availableContactMethods, getContactSettings } from './contact.service.js';
import { photosByListing } from './photos.queries.js';
import {
  activePromotionType,
  hasActivePromotion,
  promotionsByListing,
} from '../promotions/promotions.service.js';
import { publicDisplayName, toPhoto, toSummary, type SummaryRow } from './listings.serializer.js';
import { matchListingIds } from './search-engine.js';
import { verifiedBusinessNames } from '../verification/verification.service.js';
import { ownerResponse } from '../enquiries/response.js';

/**
 * The single definition of "publicly visible". Every public query uses it, so nothing
 * (including paid promotions later) can show a listing that is unapproved, paused,
 * expired, suspended, or owned by a suspended account.
 */
export function publiclyVisible(now = new Date()): SQL {
  return and(
    eq(listings.status, 'active'),
    // Listings have no end date now; an end date is only left on very old rows.
    or(isNull(listings.expiresAt), gt(listings.expiresAt, now)),
    eq(users.status, 'active'),
  )!;
}

export function isPubliclyVisible(
  listing: Pick<Listing, 'status' | 'expiresAt'>,
  owner: Pick<User, 'status'>,
): boolean {
  return (
    listing.status === 'active' &&
    (listing.expiresAt === null || listing.expiresAt.getTime() > Date.now()) &&
    owner.status === 'active'
  );
}

const summaryColumns = {
  id: listings.id,
  slug: listings.slug,
  title: listings.title,
  priceCents: listings.priceCents,
  pricePeriod: listings.pricePeriod,
  availabilityStatus: listings.availabilityStatus,
  activatedAt: listings.activatedAt,
  deliveryAvailable: listings.deliveryAvailable,
  deliveryFeeCents: listings.deliveryFeeCents,
  parishSlug: parishes.slug,
  parishName: parishes.name,
  ownerLastActiveAt: users.lastActiveAt,
};

/** Owners away this long rank after active ones (their listings stay up, see STALE_OWNER_DAYS). */
function quietOwnersLast(): SQL {
  const cutoff = new Date(Date.now() - STALE_OWNER_DAYS * 86_400_000);
  return sql`CASE WHEN ${users.lastActiveAt} < ${cutoff} THEN 1 ELSE 0 END`;
}

/** Select from listings joined with the tables every public query needs. */
function selectSummaries() {
  return db
    .select(summaryColumns)
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .innerJoin(parishes, eq(parishes.id, listings.parishId));
}

/** Photos per card: enough to flip through in the grid without making results heavy. */
const CARD_PHOTO_LIMIT = 5;

async function withCoverPhotos(rows: SummaryRow[]): Promise<ListingSummary[]> {
  const ids = rows.map((r) => r.id);
  const [photos, promotions] = await Promise.all([photosByListing(ids), promotionsByListing(ids)]);
  return rows.map((row) =>
    toSummary(
      row,
      (photos.get(row.id) ?? []).slice(0, CARD_PHOTO_LIMIT),
      activePromotionType(promotions.get(row.id)),
    ),
  );
}

export async function favouriteListings(userId: number): Promise<ListingSummary[]> {
  const rows = await selectSummaries()
    .innerJoin(favourites, eq(favourites.listingId, listings.id))
    .where(and(eq(favourites.userId, userId), publiclyVisible()))
    .orderBy(desc(favourites.createdAt))
    .limit(200);
  return withCoverPhotos(rows);
}

export async function isVisibleListingId(listingId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: listings.id })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .where(and(eq(listings.id, listingId), publiclyVisible()))
    .limit(1);
  return Boolean(row);
}

/**
 * Turns user text into a safe MySQL BOOLEAN MODE query: words only (operators stripped),
 * each matched as a prefix so "gen" finds "generator". Returns null if nothing searchable.
 */
export function toBooleanQuery(q: string | undefined): string | null {
  if (!q) return null;
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms = [...new Set(words.filter((w) => w.length >= 2))].slice(0, 8);
  return terms.length ? terms.map((t) => `${t}*`).join(' ') : null;
}

/** Live listings per category slug for the given filters; parents include their subcategories. */
async function countByCategory(where: SQL | undefined): Promise<Record<string, number>> {
  const [rows, allCategories] = await Promise.all([
    db
      .select({ categoryId: listings.categoryId, n: count() })
      .from(listings)
      .innerJoin(users, eq(users.id, listings.ownerId))
      .innerJoin(parishes, eq(parishes.id, listings.parishId))
      .where(where)
      .groupBy(listings.categoryId),
    db
      .select({ id: categories.id, slug: categories.slug, parentId: categories.parentId })
      .from(categories),
  ]);
  const byId = new Map(allCategories.map((c) => [c.id, c]));
  const counts: Record<string, number> = {};
  for (const { categoryId, n } of rows) {
    const category = byId.get(categoryId);
    if (!category) continue;
    counts[category.slug] = (counts[category.slug] ?? 0) + n;
    const parent = category.parentId ? byId.get(category.parentId) : undefined;
    if (parent) counts[parent.slug] = (counts[parent.slug] ?? 0) + n;
  }
  return counts;
}

/**
 * Turns the search words into a SQL condition plus a best-match-first ordering.
 * Meilisearch when it's set up (typos, synonyms, category names); otherwise MySQL full-text.
 */
async function textMatch(
  q: string | undefined,
): Promise<{ condition: SQL; bestFirst: SQL } | null> {
  const text = q?.trim();
  // Symbols alone ("++*") aren't a search: show everything, as if no words were typed.
  if (!text || !/[\p{L}\p{N}]/u.test(text)) return null;

  const ids = await matchListingIds(text);
  if (ids) {
    if (ids.length === 0) return { condition: sql`FALSE`, bestFirst: sql`0` };
    return {
      condition: inArray(listings.id, ids),
      // FIELD() gives each id its position in the engine's ranking (1 = best).
      bestFirst: sql`FIELD(${listings.id}, ${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )})`,
    };
  }

  const booleanQuery = toBooleanQuery(text);
  if (!booleanQuery) return null;
  const matchAll = sql`MATCH(${listings.title}, ${listings.description}) AGAINST (${booleanQuery} IN BOOLEAN MODE)`;
  return {
    condition: matchAll,
    bestFirst: sql`-(MATCH(${listings.title}) AGAINST (${booleanQuery} IN BOOLEAN MODE) * 2 + ${matchAll})`,
  };
}

async function filterConditions(
  params: ListingSearchParams,
): Promise<{ conditions: SQL[]; relevance: SQL | null }> {
  const conditions: SQL[] = [publiclyVisible()];
  let relevance: SQL | null = null;
  const match = await textMatch(params.q);
  if (match) {
    conditions.push(match.condition);
    relevance = match.bestFirst;
  }
  if (params.parish) conditions.push(eq(parishes.slug, params.parish));
  if (params.minPrice !== undefined)
    conditions.push(gte(listings.priceCents, params.minPrice * 100));
  if (params.maxPrice !== undefined)
    conditions.push(lte(listings.priceCents, params.maxPrice * 100));
  if (params.period) conditions.push(eq(listings.pricePeriod, params.period));
  if (params.available) conditions.push(eq(listings.availabilityStatus, 'available'));
  if (params.delivery) conditions.push(eq(listings.deliveryAvailable, true));
  if (params.delivery === 'free') conditions.push(eq(listings.deliveryFeeCents, 0));
  if (params.pickup) conditions.push(eq(listings.pickupAvailable, true));
  if (params.new)
    conditions.push(gt(listings.activatedAt, new Date(Date.now() - NEW_LISTING_DAYS * 86_400_000)));
  return { conditions, relevance };
}

export async function newMatchingListings(
  params: ListingSearchParams,
  since: Date,
  limit = 6,
): Promise<{ items: ListingSummary[]; total: number }> {
  const { conditions } = await filterConditions(params);
  conditions.push(gt(listings.activatedAt, since));
  if (params.category) {
    const ids = await categoryIdsForSlug(params.category);
    if (ids.length === 0) return { items: [], total: 0 };
    conditions.push(inArray(listings.categoryId, ids));
  }
  const where = and(...conditions);
  const [totals] = await db
    .select({ total: count() })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .innerJoin(parishes, eq(parishes.id, listings.parishId))
    .where(where);
  const total = totals?.total ?? 0;
  if (total === 0) return { items: [], total: 0 };
  const rows = await selectSummaries()
    .where(where)
    .orderBy(desc(listings.activatedAt))
    .limit(limit);
  return { items: await withCoverPhotos(rows), total };
}

export async function searchListings(params: ListingSearchParams): Promise<ListingSearchResults> {
  const page = params.page ?? 1;
  const { conditions, relevance } = await filterConditions(params);

  const categoryCounts = await countByCategory(and(...conditions));
  const empty = {
    items: [],
    page,
    pageSize: SEARCH_PAGE_SIZE,
    total: 0,
    totalPages: 0,
    categoryCounts,
    featured: [] as ListingSummary[],
  };

  if (params.category) {
    const ids = await categoryIdsForSlug(params.category);
    if (ids.length === 0) return empty;
    conditions.push(inArray(listings.categoryId, ids));
  }

  const where = and(...conditions);

  // Featured strip: promoted listings matching the same filters, shown above page 1.
  // Shuffled so every featured listing gets a fair share of the top spots.
  const featured =
    page === 1
      ? await withCoverPhotos(
          await selectSummaries()
            .where(and(where, hasActivePromotion('featured')))
            .orderBy(sql`RAND()`)
            .limit(FEATURED_STRIP_SIZE),
        )
      : [];

  const [totals] = await db
    .select({ total: count() })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .innerJoin(parishes, eq(parishes.id, listings.parishId))
    .where(where);
  const total = totals?.total ?? 0;
  if (total === 0) return { ...empty, featured };

  let sort: SearchSort = params.sort ?? (relevance ? 'relevance' : 'newest');
  if (sort === 'relevance' && !relevance) sort = 'newest';
  // Boosted listings rank first in the default orderings. Explicit price sorts stay pure, so
  // "cheapest first" is always honest.
  const boostedFirst = sql`CASE WHEN ${hasActivePromotion('boost')} THEN 0 ELSE 1 END`;
  const orderBy: SQL[] = {
    relevance: relevance
      ? [boostedFirst, quietOwnersLast(), sql`${relevance} ASC`, desc(listings.activatedAt)]
      : [],
    newest: [boostedFirst, quietOwnersLast(), desc(listings.activatedAt), desc(listings.id)],
    price_asc: [asc(listings.priceCents), desc(listings.id)],
    price_desc: [desc(listings.priceCents), desc(listings.id)],
  }[sort];

  const rows = await selectSummaries()
    .where(where)
    .orderBy(...orderBy)
    .limit(SEARCH_PAGE_SIZE)
    .offset((page - 1) * SEARCH_PAGE_SIZE);

  return {
    items: await withCoverPhotos(rows),
    page,
    pageSize: SEARCH_PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / SEARCH_PAGE_SIZE),
    categoryCounts,
    featured,
  };
}

export async function recentListings(limit = 8): Promise<ListingSummary[]> {
  const rows = await selectSummaries()
    .where(publiclyVisible())
    .orderBy(desc(listings.activatedAt), desc(listings.id))
    .limit(limit);
  return withCoverPhotos(rows);
}

export async function similarListings(
  listing: Pick<Listing, 'id' | 'categoryId'>,
  limit = 4,
): Promise<ListingSummary[]> {
  const ids = await categoryGroupIds(listing.categoryId);
  const rows = await selectSummaries()
    .where(and(publiclyVisible(), inArray(listings.categoryId, ids), ne(listings.id, listing.id)))
    .orderBy(desc(listings.activatedAt))
    .limit(limit);
  return withCoverPhotos(rows);
}

/**
 * A listing that was live once but isn't any more (removed, paused or taken down), for its
 * "No longer available" page. Null if the address never had a public listing.
 */
export async function findFormerListing(
  slug: string,
): Promise<Pick<Listing, 'id' | 'categoryId' | 'title'> | null> {
  const [row] = await db
    .select({
      id: listings.id,
      categoryId: listings.categoryId,
      title: listings.title,
      activatedAt: listings.activatedAt,
    })
    .from(listings)
    .where(eq(listings.slug, slug))
    .limit(1);
  return row?.activatedAt ? row : null;
}

const parentCategories = alias(categories, 'parent_categories');

/**
 * A listing page. Returns null if the listing doesn't exist or isn't public, except that
 * its owner and admins can preview it (e.g. while it's in review).
 */
export async function getListingDetail(
  slug: string,
  viewer: User | undefined,
): Promise<{ detail: ListingDetail; listing: Listing } | null> {
  const [row] = await db
    .select({
      listing: listings,
      owner: {
        id: users.id,
        fullName: users.fullName,
        status: users.status,
        createdAt: users.createdAt,
        lastActiveAt: users.lastActiveAt,
      },
      parish: { slug: parishes.slug, name: parishes.name },
      category: { slug: categories.slug, name: categories.name },
      parent: { slug: parentCategories.slug, name: parentCategories.name },
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .innerJoin(parishes, eq(parishes.id, listings.parishId))
    .innerJoin(categories, eq(categories.id, listings.categoryId))
    .leftJoin(parentCategories, eq(parentCategories.id, categories.parentId))
    .where(eq(listings.slug, slug))
    .limit(1);
  if (!row) return null;

  const { listing, owner } = row;
  const isPublic = isPubliclyVisible(listing, owner);
  const canPreview =
    viewer !== undefined && (viewer.id === listing.ownerId || viewer.role === 'admin');
  if (!isPublic && !canPreview) return null;

  const photos = (await photosByListing([listing.id])).get(listing.id) ?? [];
  const promotions = (await promotionsByListing([listing.id])).get(listing.id);
  const summary = toSummary(
    {
      ...listing,
      parishSlug: row.parish.slug,
      parishName: row.parish.name,
      ownerLastActiveAt: owner.lastActiveAt,
    },
    photos,
    isPublic ? activePromotionType(promotions) : null,
  );

  return {
    listing,
    detail: {
      ...summary,
      description: listing.description,
      category: { ...row.category, parent: row.parent?.slug ? row.parent : null },
      pickupAvailable: listing.pickupAvailable,
      deliveryAvailable: listing.deliveryAvailable,
      deliveryNotes: listing.deliveryNotes,
      deliveryFeeCents: listing.deliveryAvailable ? listing.deliveryFeeCents : null,
      conditions: listing.conditions,
      availabilityUpdatedAt: listing.availabilityUpdatedAt.toISOString(),
      photos: photos.map(toPhoto),
      contactMethods: availableContactMethods(await getContactSettings(owner.id)),
      owner: {
        displayName: publicDisplayName(owner.fullName),
        memberSince: owner.createdAt.toISOString(),
        verifiedBusiness: (await verifiedBusinessNames([owner.id])).get(owner.id) ?? null,
        response: await ownerResponse(owner.id),
      },
      isPreview: !isPublic,
      viewerIsOwner: viewer?.id === listing.ownerId,
      ...(isPublic ? {} : { status: listing.status }),
    },
  };
}
