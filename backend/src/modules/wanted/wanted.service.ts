import { and, count, desc, eq, gt, inArray, isNotNull, ne, sql, type SQL } from 'drizzle-orm';
import {
  formatJMD,
  MAX_OPEN_WANTED,
  PRICE_PERIOD_LABELS,
  WANTED_DAYS,
  wantedInputSchema,
  type Paginated,
  type WantedPost,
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
import { badRequest, conflict, notFound } from '../../lib/errors.js';
import { kickOutbox, queueEmail } from '../../lib/email/outbox.js';
import { logger } from '../../lib/logger.js';
import { wantedMatchTemplate } from '../../lib/email/templates/wanted.js';
import { categoryIdsForSlug, parishExists } from '../catalog/catalog.service.js';
import { publiclyVisible } from '../listings/listings.public.js';
import { publicDisplayName } from '../listings/listings.serializer.js';

type WantedData = z.output<typeof wantedInputSchema>;

const DAY_MS = 24 * 60 * 60 * 1000;
const PAGE_SIZE = 20;
const MAX_OWNER_ALERTS = 100;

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

export async function listWanted(
  filters: { category?: string; parish?: string; page: number },
  viewer: User | null,
): Promise<Paginated<WantedPost>> {
  const conditions: (SQL | undefined)[] = [visible()];
  if (filters.category) {
    const ids = await categoryIdsForSlug(filters.category);
    if (ids.length === 0)
      return { items: [], page: 1, pageSize: PAGE_SIZE, total: 0, totalPages: 0 };
    conditions.push(inArray(wantedPosts.categoryId, ids));
  }
  if (filters.parish) conditions.push(eq(parishes.slug, filters.parish));
  const where = and(...conditions);

  const [totals] = await db
    .select({ n: count() })
    .from(wantedPosts)
    .innerJoin(users, eq(users.id, wantedPosts.userId))
    .innerJoin(parishes, eq(parishes.id, wantedPosts.parishId))
    .where(where);
  const total = totals?.n ?? 0;
  const rows = await selectPosts()
    .where(where)
    .orderBy(desc(wantedPosts.createdAt))
    .limit(PAGE_SIZE)
    .offset((filters.page - 1) * PAGE_SIZE);
  return {
    items: rows.map((r) => toWanted(r, viewer)),
    page: filters.page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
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

  const post = await getWanted(id, user);
  await alertMatchingOwners(post, user.id, data.categoryId).catch((error) =>
    logger.error({ err: error, wantedId: post.id }, 'Failed to alert owners about a wanted post'),
  );
  return post;
}

async function alertMatchingOwners(post: WantedPost, posterId: number, categoryId: number) {
  const [category] = await db
    .select({ slug: categories.slug })
    .from(categories)
    .where(eq(categories.id, categoryId));
  const categoryIds = category ? await categoryIdsForSlug(category.slug) : [categoryId];

  const owners = await db
    .selectDistinct({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      sameParish: sql<number>`MAX(${parishes.slug} = ${post.parish.slug})`,
      sample: sql<string>`MIN(${listings.title})`,
    })
    .from(listings)
    .innerJoin(users, eq(users.id, listings.ownerId))
    .innerJoin(parishes, eq(parishes.id, listings.parishId))
    .where(
      and(
        publiclyVisible(),
        inArray(listings.categoryId, categoryIds),
        ne(users.id, posterId),
        isNotNull(users.emailVerifiedAt),
      ),
    )
    .groupBy(users.id, users.email, users.fullName)
    .orderBy(desc(sql`MAX(${parishes.slug} = ${post.parish.slug})`))
    .limit(MAX_OWNER_ALERTS);
  if (owners.length === 0) return;

  const budget =
    post.budgetCents && post.budgetPeriod
      ? `${formatJMD(post.budgetCents)} ${PRICE_PERIOD_LABELS[post.budgetPeriod]}`
      : null;
  await db.transaction(async (tx) => {
    for (const owner of owners) {
      await queueEmail(
        tx,
        owner.email,
        'wanted_match',
        wantedMatchTemplate({
          ownerName: owner.fullName.split(' ')[0] ?? owner.fullName,
          posterName: post.poster.name,
          title: post.title,
          parish: post.parish.name,
          budget,
          yourListing: owner.sample,
          url: `${env.APP_URL}/wanted/${post.id}`,
        }),
      );
    }
  });
  kickOutbox();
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

export async function removeWanted(id: number): Promise<void> {
  const [result] = await db
    .update(wantedPosts)
    .set({ status: 'removed' })
    .where(eq(wantedPosts.id, id));
  if (result.affectedRows === 0) throw notFound('Post not found.');
}
