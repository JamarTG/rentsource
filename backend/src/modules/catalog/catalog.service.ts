import { and, asc, eq, or } from 'drizzle-orm';
import type { Category, Parish } from '@rentsource/shared';
import { db } from '../../db/client.js';
import { categories, parishes } from '../../db/schema/index.js';

export async function listParishes(): Promise<Parish[]> {
  return db
    .select({ id: parishes.id, slug: parishes.slug, name: parishes.name })
    .from(parishes)
    .orderBy(asc(parishes.sortOrder), asc(parishes.name));
}

/** Active categories as a tree. A subcategory is hidden when its parent is inactive. */
export async function listCategoryTree(): Promise<Category[]> {
  const rows = await db
    .select({
      id: categories.id,
      parentId: categories.parentId,
      slug: categories.slug,
      name: categories.name,
      description: categories.description,
    })
    .from(categories)
    .where(eq(categories.isActive, true))
    .orderBy(asc(categories.sortOrder), asc(categories.name));

  const topLevel = new Map<number, Category>();
  for (const row of rows) {
    if (row.parentId === null) {
      topLevel.set(row.id, {
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        children: [],
      });
    }
  }
  for (const row of rows) {
    if (row.parentId !== null) {
      topLevel.get(row.parentId)?.children.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        children: [],
      });
    }
  }
  return [...topLevel.values()];
}

/** The category with this slug plus its active subcategories. Empty if not found or inactive. */
export async function categoryIdsForSlug(slug: string): Promise<number[]> {
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.slug, slug), eq(categories.isActive, true)))
    .limit(1);
  if (!category) return [];
  const children = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.parentId, category.id), eq(categories.isActive, true)));
  return [category.id, ...children.map((c) => c.id)];
}

/** For "similar listings": the category's whole family (its top-level parent and all siblings). */
export async function categoryGroupIds(categoryId: number): Promise<number[]> {
  const [category] = await db
    .select({ id: categories.id, parentId: categories.parentId })
    .from(categories)
    .where(eq(categories.id, categoryId))
    .limit(1);
  if (!category) return [categoryId];
  const rootId = category.parentId ?? category.id;
  const family = await db
    .select({ id: categories.id })
    .from(categories)
    .where(or(eq(categories.id, rootId), eq(categories.parentId, rootId)));
  return family.map((c) => c.id);
}

/**
 * A category a listing can be filed under: active, under an active parent, and with no
 * active subcategories of its own (owners must pick the most specific option).
 */
export async function isAssignableCategory(categoryId: number): Promise<boolean> {
  const rows = await db
    .select()
    .from(categories)
    .where(or(eq(categories.id, categoryId), eq(categories.parentId, categoryId)));
  const category = rows.find((c) => c.id === categoryId);
  if (!category?.isActive) return false;
  if (rows.some((c) => c.parentId === categoryId && c.isActive)) return false;
  if (category.parentId === null) return true;
  const [parent] = await db
    .select({ isActive: categories.isActive })
    .from(categories)
    .where(eq(categories.id, category.parentId));
  return parent?.isActive === true;
}

export async function parishExists(parishId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: parishes.id })
    .from(parishes)
    .where(eq(parishes.id, parishId))
    .limit(1);
  return row !== undefined;
}
