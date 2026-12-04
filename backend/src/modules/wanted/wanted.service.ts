import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  like,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  addDays,
  formatJMD,
  jamaicaToday,
  MAX_OPEN_WANTED,
  PRICE_PERIOD_LABELS,
  WANTED_DAYS,
  WANTED_SOON_DAYS,
  wantedInputSchema,
  type WantedPost,
  type WantedSearchResults,
  type WantedSort,
} from '@rentsource/shared';
import type { z } from 'zod';
import { env } from '../../config/env.js';
import { db } from '../../db/client.js';
import {
  categories,
  conversations,
  listings,
  parishes,
  users,
  wantedPosts,
  type User,
  type WantedPostRow,
} from '../../db/schema/index.js';
import { HttpError, badRequest, conflict, notFound } from '../../lib/errors.js';
import { checkText } from '../moderation/auto-check.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import { logger } from '../../lib/logger.js';
import { wantedDigestTemplate } from '../../lib/email/templates/wanted.js';
import { categoryIdsForSlug, parishExists } from '../catalog/catalog.service.js';
import { publiclyVisible } from '../listings/listings.public.js';
import { publicDisplayName } from '../listings/listings.serializer.js';
import { logStaffAction } from '../admin/staff-log.js';

type WantedData = z.output<typeof wantedInputSchema>;

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 20;

const visible = () =>
  and(
    eq(wantedPosts.status, 'open'),
    gt(wantedPosts.expiresAt, new Date()),
    eq(users.status, 'active'),
  );

function selectPosts() {
  return db
    .select({
      post: wantedPosts,
      categorySlug: categories.slug,
      categoryName: categories.name,
      parishSlug: parishes.slug,
      parishName: parishes.name,
      posterName: users.fullName,
      posterSince: users.createdAt,
      replyCount: sql<number>`(SELECT COUNT(*) FROM ${conversations} c WHERE c.wanted_id = ${wantedPosts.id})`,
    })
    .from(wantedPosts)
    .innerJoin(users, eq(users.id, wantedPosts.userId))
    .innerJoin(categories, eq(categories.id, wantedPosts.categoryId))
    .innerJoin(parishes, eq(parishes.id, wantedPosts.parishId));
}

type PostRow = Awaited<ReturnType<ReturnType<typeof selectPosts>['where']>>[number];

function toWanted(r: PostRow, viewer: User | null): WantedPost {
  return {
    id: r.post.id,
    title: r.post.title,
    description: r.post.description,
    category: { slug: r.categorySlug, name: r.categoryName },
    parish: { slug: r.parishSlug, name: r.parishName },
    budgetCents: r.post.budgetCents,
    budgetPeriod: r.post.budgetPeriod,
    neededFrom: r.post.neededFrom,
    neededUntil: r.post.neededUntil,
    poster: { name: publicDisplayName(r.posterName), memberSince: r.posterSince.toISOString() },
    status: r.post.status,
    createdAt: r.post.createdAt.toISOString(),
    expiresAt: r.post.expiresAt.toISOString(),
    replyCount: Number(r.replyCount ?? 0),
    viewerIsPoster: viewer?.id === r.post.userId,
  };
}

export interface WantedFilters {
  category?: string;
  parish?: string;
  /** Words that must all appear in the title or description. */
  q?: string;
  sort?: WantedSort;
  /** Only posts needed within the next WANTED_SOON_DAYS days. */
  soon?: '1';
  page: number;
}

/** Every word must appear in the title or description. Active posts are few (30-day expiry). */
function keywordConditions(q: string | undefined): SQL[] {
  const words = (q?.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 6);
  return words.map((word) => {
    const term = `%${word}%`;
    return or(like(wantedPosts.title, term), like(wantedPosts.description, term))!;
  });
}

/** Open posts per category slug for the given filters; parents include their subcategories. */
async function countByCategory(where: SQL | undefined): Promise<Record<string, number>> {
  const [rows, allCategories] = await Promise.all([
    db
      .select({ categoryId: wantedPosts.categoryId, n: count() })
      .from(wantedPosts)
      .innerJoin(users, eq(users.id, wantedPosts.userId))
      .innerJoin(parishes, eq(parishes.id, wantedPosts.parishId))
      .where(where)
      .groupBy(wantedPosts.categoryId),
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

export async function listWanted(
  filters: WantedFilters,
  viewer: User | null,
): Promise<WantedSearchResults> {
  const conditions: SQL[] = [visible()!, ...keywordConditions(filters.q)];
  if (filters.parish) conditions.push(eq(parishes.slug, filters.parish));
  if (filters.soon) {
    conditions.push(
      isNotNull(wantedPosts.neededFrom),
      lte(wantedPosts.neededFrom, addDays(jamaicaToday(), WANTED_SOON_DAYS)),
    );
  }
  // Category counts follow every filter except the category itself.
  const categoryCounts = await countByCategory(and(...conditions));
  const empty = {
    items: [],
    page: 1,
    pageSize: PAGE_SIZE,
    total: 0,
    totalPages: 0,
    categoryCounts,
  };

  if (filters.category) {
    const ids = await categoryIdsForSlug(filters.category);
    if (ids.length === 0) return empty;
    conditions.push(inArray(wantedPosts.categoryId, ids));
  }
  const where = and(...conditions);

  const [totals] = await db
    .select({ n: count() })
    .from(wantedPosts)
    .innerJoin(users, eq(users.id, wantedPosts.userId))
    .innerJoin(parishes, eq(parishes.id, wantedPosts.parishId))
    .where(where);
  const total = totals?.n ?? 0;
  if (total === 0) return empty;

  const orderBy =
    filters.sort === 'soonest'
      ? [
          sql`${wantedPosts.neededFrom} IS NULL`,
          asc(wantedPosts.neededFrom),
          desc(wantedPosts.createdAt),
        ]
      : [desc(wantedPosts.createdAt), desc(wantedPosts.id)];
  const rows = await selectPosts()
    .where(where)
    .orderBy(...orderBy)
    .limit(PAGE_SIZE)
    .offset((filters.page - 1) * PAGE_SIZE);
  return {
    items: rows.map((r) => toWanted(r, viewer)),
    page: filters.page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
    categoryCounts,
  };
}

export async function getWanted(id: number, viewer: User | null): Promise<WantedPost> {
  const [row] = await selectPosts().where(eq(wantedPosts.id, id));
  if (!row) throw notFound('This post is no longer available.');
  const isPoster = viewer?.id === row.post.userId;
  const isAdmin = viewer?.role === 'admin';
  const open = row.post.status === 'open' && row.post.expiresAt > new Date();
  if (!open && !isPoster && !isAdmin) throw notFound('This post is no longer available.');
  return toWanted(row, viewer);
}

export async function listMyWanted(user: User): Promise<WantedPost[]> {
  const rows = await selectPosts()
    .where(and(eq(wantedPosts.userId, user.id), ne(wantedPosts.status, 'removed')))
    .orderBy(desc(wantedPosts.createdAt))
    .limit(50);
  return rows.map((r) => toWanted(r, user));
}

async function assertCategory(categoryId: number) {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, categoryId), eq(categories.isActive, true)));
  if (!row) throw badRequest('Choose a valid category.', 'invalid_category');
}

export async function createWanted(user: User, data: WantedData): Promise<WantedPost> {
  // Wanted posts go live at once (no review queue), so anything the check finds must be fixed.
  const check = checkText({ title: data.title, description: data.description });
  if (check.flags.length)
    throw new HttpError(422, 'auto_flagged', 'Fix the marked fields to post.', check.fieldErrors);
  await assertCategory(data.categoryId);
  if (!(await parishExists(data.parishId)))
    throw badRequest('Choose a valid parish.', 'invalid_parish');

  const [open] = await db
    .select({ n: count() })
    .from(wantedPosts)
    .where(
      and(
        eq(wantedPosts.userId, user.id),
        eq(wantedPosts.status, 'open'),
        gt(wantedPosts.expiresAt, new Date()),
      ),
    );
  const [duplicate] = await db
    .select({ id: wantedPosts.id })
    .from(wantedPosts)
    .where(
      and(
        eq(wantedPosts.userId, user.id),
        eq(wantedPosts.status, 'open'),
        gt(wantedPosts.expiresAt, new Date()),
        eq(wantedPosts.title, data.title),
      ),
    )
    .limit(1);
  if (duplicate) {
    throw conflict('You already have an open post with this title.', 'duplicate_wanted');
  }
  if ((open?.n ?? 0) >= MAX_OPEN_WANTED) {
    throw conflict(
      `You can have up to ${MAX_OPEN_WANTED} open posts. Close one you no longer need first.`,
      'too_many_wanted',
    );
  }

  const now = new Date();
  const id = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(wantedPosts)
      .values({
        ...data,
        userId: user.id,
        expiresAt: new Date(now.getTime() + WANTED_DAYS * DAY_MS),
      })
      .$returningId();
    return created!.id;
  });

  // Owners hear about it in the daily digest (sendWantedDigests), not one email per post.
  return getWanted(id, user);
}

/** Most posts listed in one digest email; the rest are summed up with a link. */
const DIGEST_MAX_POSTS = 5;
/** Upper bound on owners alerted per post, so one post can't fan out without limit. */
const MAX_OWNERS_PER_POST = 500;

/**
 * Once a day: each owner with live listings gets ONE email about the new wanted posts in
 * their categories from the last 24 hours (same parish first). Scales to many posts without
 * flooding inboxes, which would also hurt delivery of every other email we send.
 */
export async function sendWantedDigests(now = new Date()): Promise<number> {
  const since = new Date(now.getTime() - DAY_MS);
  const recent = await selectPosts()
    .where(and(visible(), gte(wantedPosts.createdAt, since)))
    .orderBy(desc(wantedPosts.createdAt));
  if (recent.length === 0) return 0;

  const byOwner = new Map<
    number,
    { email: string; fullName: string; posts: { post: WantedPost; sameParish: boolean }[] }
  >();
  for (const row of recent) {
    const post = toWanted(row, null);
    const categoryIds = await categoryIdsForSlug(row.categorySlug);
    const owners = await db
      .selectDistinct({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        sameParish: sql<number>`MAX(${parishes.slug} = ${row.parishSlug})`,
      })
      .from(listings)
      .innerJoin(users, eq(users.id, listings.ownerId))
      .innerJoin(parishes, eq(parishes.id, listings.parishId))
      .where(
        and(
          publiclyVisible(),
          inArray(listings.categoryId, categoryIds.length ? categoryIds : [row.post.categoryId]),
          ne(users.id, row.post.userId),
          isNotNull(users.emailVerifiedAt),
        ),
      )
      .groupBy(users.id, users.email, users.fullName)
      .limit(MAX_OWNERS_PER_POST);
    for (const owner of owners) {
      const entry = byOwner.get(owner.id) ?? {
        email: owner.email,
        fullName: owner.fullName,
        posts: [],
      };
      entry.posts.push({ post, sameParish: Number(owner.sameParish) === 1 });
      byOwner.set(owner.id, entry);
    }
  }
  if (byOwner.size === 0) return 0;

  await db.transaction(async (tx) => {
    for (const owner of byOwner.values()) {
      const sorted = [...owner.posts].sort((a, b) => Number(b.sameParish) - Number(a.sameParish));
      await queueEmail(
        tx,
        owner.email,
        'wanted_digest',
        wantedDigestTemplate({
          ownerName: owner.fullName.split(' ')[0] ?? owner.fullName,
          total: sorted.length,
          posts: sorted.slice(0, DIGEST_MAX_POSTS).map(({ post }) => ({
            title: post.title,
            details: [
              post.parish.name,
              post.budgetCents && post.budgetPeriod
                ? `up to ${formatJMD(post.budgetCents)} ${PRICE_PERIOD_LABELS[post.budgetPeriod]}`
                : null,
            ]
              .filter(Boolean)
              .join(' · '),
            url: `${env.APP_URL}/wanted/${post.id}`,
          })),
          allUrl: `${env.APP_URL}/wanted`,
        }),
      );
    }
  });
  kickOutbox();
  logger.info({ owners: byOwner.size, posts: recent.length }, 'Wanted digests queued');
  return byOwner.size;
}

async function ownPost(user: User, id: number): Promise<WantedPostRow> {
  const [row] = await db
    .select()
    .from(wantedPosts)
    .where(and(eq(wantedPosts.id, id), eq(wantedPosts.userId, user.id)));
  if (!row) throw notFound('Post not found.');
  return row;
}

export async function closeWanted(user: User, id: number): Promise<WantedPost> {
  await ownPost(user, id);
  await db.update(wantedPosts).set({ status: 'closed' }).where(eq(wantedPosts.id, id));
  return getWanted(id, user);
}

export async function removeWanted(admin: User, id: number): Promise<void> {
  const [post] = await db
    .select({ title: wantedPosts.title })
    .from(wantedPosts)
    .where(eq(wantedPosts.id, id));
  const [result] = await db
    .update(wantedPosts)
    .set({ status: 'removed' })
    .where(eq(wantedPosts.id, id));
  if (result.affectedRows === 0 || !post) throw notFound('Post not found.');
  await logStaffAction(
    db,
    admin,
    'wanted_removed',
    `removed the Wanted post "${post.title}"`,
    '/wanted',
  );
}
