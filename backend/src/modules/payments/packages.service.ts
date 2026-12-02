import { and, asc, eq } from 'drizzle-orm';
import {
  formatJMD,
  PACKAGE_KIND_LABELS,
  type ListingPackage,
  type PackageInput,
  type PackageKind,
  type PackageUpdate,
} from '@rentsource/shared';
import { db } from '../../db/client.js';
import { listingPackages, type ListingPackageRow, type User } from '../../db/schema/index.js';
import { notFound } from '../../lib/errors.js';
import { logStaffAction } from '../admin/staff-log.js';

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

export async function createPackage(admin: User, input: PackageInput): Promise<ListingPackage> {
  const [result] = await db.insert(listingPackages).values({
    kind: input.kind,
    name: input.name,
    durationDays: input.durationDays,
    priceCents: input.priceCents,
    isActive: input.isActive ?? true,
    sortOrder: input.sortOrder ?? 0,
  });
  await logStaffAction(
    db,
    admin,
    'package_created',
    `added the ${PACKAGE_KIND_LABELS[input.kind]} package "${input.name}" at ${formatJMD(input.priceCents)} for ${input.durationDays} days`,
    '/admin/packages',
  );
  return getPackage(result.insertId);
}

export async function updatePackage(
  admin: User,
  id: number,
  input: PackageUpdate,
): Promise<ListingPackage> {
  const before = await getPackage(id);
  if (Object.keys(input).length > 0) {
    await db.update(listingPackages).set(input).where(eq(listingPackages.id, id));
    const after = await getPackage(id);
    const changes = [
      before.priceCents !== after.priceCents &&
        `price ${formatJMD(before.priceCents)} → ${formatJMD(after.priceCents)}`,
      before.durationDays !== after.durationDays &&
        `length ${before.durationDays} → ${after.durationDays} days`,
      before.isActive !== after.isActive && (after.isActive ? 'switched on' : 'switched off'),
      before.name !== after.name && `renamed to "${after.name}"`,
    ].filter(Boolean);
    if (changes.length) {
      await logStaffAction(
        db,
        admin,
        'package_updated',
        `changed the ${PACKAGE_KIND_LABELS[after.kind]} package "${before.name}": ${changes.join(', ')}`,
        '/admin/packages',
      );
    }
  }
  return getPackage(id);
}
