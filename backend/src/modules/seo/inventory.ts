import { asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/mysql-core';
import type { Category, Parish } from '@rentsource/shared';
import { isTest } from '../../config/env.js';
import { db } from '../../db/client.js';
import { categories, listings, parishes, users } from '../../db/schema/index.js';
import { listCategoryTree, listParishes } from '../catalog/catalog.service.js';
import { photosByListing } from '../listings/photos.queries.js';
import { publiclyVisible } from '../listings/listings.public.js';
import { toPhoto } from '../listings/listings.serializer.js';

/**
 * Every live listing in one small structure, refreshed every few minutes. It powers the
 * sitemap, which category/parish pages exist and get indexed, and the internal links between
 * them, so each new listing strengthens its category, its parish and their combination.
 */
export interface InventoryListing {
  slug: string;
  title: string;
  updatedAt: Date;
  categorySlug: string;
  parentSlug: string | null;
  parishSlug: string;
  photoUrls: string[];
}

export interface Inventory {
  listings: InventoryListing[];
  categories: Category[];
  parishes: Parish[];
  /** Live listings per "category|parish" key; either side may be empty (= all). */
  counts: Map<string, number>;
  /** Most recent change per "category|parish" key: the sitemap's lastmod. */
  lastChanged: Map<string, Date>;
}

export const comboKey = (category?: string | null, parish?: string | null) =>
  `${category ?? ''}|${parish ?? ''}`;

/** Photos per listing in the sitemap: enough for Google Images, small enough to stay fast. */
const SITEMAP_PHOTOS = 5;

const parentCategories = alias(categories, 'parent_categories');

async function loadInventory(): Promise<Inventory> {
  const [rows, categoryTree, parishList] = await Promise.all([
    db
      .select({
        id: listings.id,
        slug: listings.slug,
        title: listings.title,
        updatedAt: listings.updatedAt,
        categorySlug: categories.slug,
        parentSlug: parentCategories.slug,
        parishSlug: parishes.slug,
      })
      .from(listings)
      .innerJoin(users, eq(users.id, listings.ownerId))
      .innerJoin(parishes, eq(parishes.id, listings.parishId))
      .innerJoin(categories, eq(categories.id, listings.categoryId))
      .leftJoin(parentCategories, eq(parentCategories.id, categories.parentId))
      .where(publiclyVisible())
      .orderBy(asc(listings.id)),
    listCategoryTree(),
    listParishes(),
  ]);

  const photos = await photosByListing(rows.map((r) => r.id));
  const counts = new Map<string, number>();
  const lastChanged = new Map<string, Date>();
  const items: InventoryListing[] = rows.map((row) => {
    // A listing counts towards its category, that category's parent and "all", each both in
    // its parish and Jamaica-wide.
    const categoryKeys = row.parentSlug
      ? [row.categorySlug, row.parentSlug, null]
      : [row.categorySlug, null];
    for (const category of categoryKeys) {
      for (const parish of [row.parishSlug, null]) {
        const key = comboKey(category, parish);
        counts.set(key, (counts.get(key) ?? 0) + 1);
        const previous = lastChanged.get(key);
        if (!previous || previous < row.updatedAt) lastChanged.set(key, row.updatedAt);
      }
    }
    return {
      slug: row.slug,
      title: row.title,
      updatedAt: row.updatedAt,
      categorySlug: row.categorySlug,
      parentSlug: row.parentSlug,
      parishSlug: row.parishSlug,
      photoUrls: (photos.get(row.id) ?? []).slice(0, SITEMAP_PHOTOS).map((p) => toPhoto(p).url),
    };
  });
  return { listings: items, categories: categoryTree, parishes: parishList, counts, lastChanged };
}

const TTL_MS = 5 * 60_000;
let cached: { at: number; value: Promise<Inventory> } | undefined;

/** Cached for a few minutes; tests always read fresh data. */
export function getInventory(): Promise<Inventory> {
  if (isTest || !cached || Date.now() - cached.at > TTL_MS) {
    const value = loadInventory();
    cached = { at: Date.now(), value };
    // A failed load shouldn't stick: the next request tries again.
    value.catch(() => {
      if (cached?.value === value) cached = undefined;
    });
  }
  return cached.value;
}

/** Category (top-level or sub) by slug, with its parent when it's a subcategory. */
export function findCategory(
  inventory: Inventory,
  slug: string,
): { category: Category; parent: Category | null } | null {
  for (const top of inventory.categories) {
    if (top.slug === slug) return { category: top, parent: null };
    const child = top.children.find((c) => c.slug === slug);
    if (child) return { category: child, parent: top };
  }
  return null;
}
