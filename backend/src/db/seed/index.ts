import { fileURLToPath } from 'node:url';
import { eq, sql } from 'drizzle-orm';
import { PARISHES } from '@rentsource/shared';
import { db, pool } from '../client.js';
import { categories, parishes } from '../schema/index.js';
import { logger } from '../../lib/logger.js';
import { SEED_CATEGORIES } from './categories.js';

/**
 * Seeds reference data only (parishes and the starting category structure).
 * Idempotent: existing rows are left untouched so admin edits are never overwritten.
 */
export async function seedReferenceData() {
  await db
    .insert(parishes)
    .values(PARISHES.map((p, index) => ({ ...p, sortOrder: index })))
    .onDuplicateKeyUpdate({ set: { slug: sql`${parishes.slug}` } });

  for (const [index, category] of SEED_CATEGORIES.entries()) {
    await db
      .insert(categories)
      .values({
        slug: category.slug,
        name: category.name,
        description: category.description ?? null,
        isActive: category.isActive ?? true,
        sortOrder: index,
      })
      .onDuplicateKeyUpdate({ set: { slug: sql`${categories.slug}` } });

    const [parent] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, category.slug));
    if (!parent || !category.children?.length) continue;

    await db
      .insert(categories)
      .values(
        category.children.map((child, childIndex) => ({
          slug: child.slug,
          name: child.name,
          parentId: parent.id,
          sortOrder: childIndex,
        })),
      )
      .onDuplicateKeyUpdate({ set: { slug: sql`${categories.slug}` } });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await seedReferenceData();
    logger.info('Reference data seeded');
  } catch (error) {
    logger.error({ err: error }, 'Seeding failed');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
