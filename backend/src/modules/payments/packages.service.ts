import { and, asc, eq } from 'drizzle-orm';
import type { ListingPackage, PackageInput, PackageKind, PackageUpdate } from '@rentsource/shared';
import { db } from '../../db/client.js';
import { listingPackages, type ListingPackageRow } from '../../db/schema/index.js';
import { notFound } from '../../lib/errors.js';

const toPackage = (row: ListingPackageRow): ListingPackage => ({
  id: row.id,
  kind: row.kind,
  name: row.name,
  durationDays: row.durationDays,
  priceCents: row.priceCents,
  isActive: row.isActive,
  sortOrder: row.sortOrder,
});

const ordering = [
  asc(listingPackages.kind),
  asc(listingPackages.sortOrder),
  asc(listingPackages.durationDays),
];

export async function listPackages(): Promise<ListingPackage[]> {
  const rows = await db
    .select()
    .from(listingPackages)
    .orderBy(...ordering);
  return rows.map(toPackage);
}

export async function listActivePackages(kind?: PackageKind): Promise<ListingPackage[]> {
  const rows = await db
    .select()
    .from(listingPackages)
    .where(
      and(eq(listingPackages.isActive, true), kind ? eq(listingPackages.kind, kind) : undefined),
    )
    .orderBy(...ordering);
  return rows.map(toPackage);
}

export async function getPackage(id: number): Promise<ListingPackage> {
  const [row] = await db.select().from(listingPackages).where(eq(listingPackages.id, id));
  if (!row) throw notFound('Package not found.');
  return toPackage(row);
}

export async function createPackage(input: PackageInput): Promise<ListingPackage> {
  const [result] = await db.insert(listingPackages).values({
    kind: input.kind,
    name: input.name,
    durationDays: input.durationDays,
    priceCents: input.priceCents,
    isActive: input.isActive ?? true,
    sortOrder: input.sortOrder ?? 0,
  });
  return getPackage(result.insertId);
}

export async function updatePackage(id: number, input: PackageUpdate): Promise<ListingPackage> {
  await getPackage(id);
  if (Object.keys(input).length > 0) {
    await db.update(listingPackages).set(input).where(eq(listingPackages.id, id));
  }
  return getPackage(id);
}
