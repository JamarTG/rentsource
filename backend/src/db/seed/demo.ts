/**
 * Fills the database with demo listings for development and design review.
 *
 *   npm run db:seed:demo              add demo owners and listings (replaces any previous demo data)
 *   npm run db:seed:demo -- --remove  remove all demo data and photos
 *
 * Demo owners use @example.com addresses (a reserved domain that never receives mail) and
 * random passwords, so nobody can log in as them. Refuses to run in production.
 */
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { and, inArray, like } from 'drizzle-orm';
import sharp from 'sharp';
import { isProduction } from '../../config/env.js';
import { db, pool } from '../client.js';
import {
  categories,
  listingPhotos,
  listings,
  ownerContactSettings,
  parishes,
  users,
} from '../schema/index.js';
import { processListingPhoto } from '../../lib/images.js';
import { logger } from '../../lib/logger.js';
import { uniqueSlug } from '../../lib/slug.js';
import { storage } from '../../lib/storage.js';
import { hashPassword } from '../../modules/auth/password.js';
import { photoKeys } from '../../modules/listings/listings.serializer.js';
import { seedReferenceData } from './index.js';
import { getDemoPhotos } from './demo-images.js';
import {
  DEMO_EMAIL_DOMAIN,
  DEMO_EMAIL_PREFIX,
  DEMO_LISTINGS,
  DEMO_OWNERS,
  type DemoListing,
} from './demo-data.js';

const DAY_MS = 86_400_000;
const isDemoEmail = like(users.email, `${DEMO_EMAIL_PREFIX}%${DEMO_EMAIL_DOMAIN}`);

/** Colour per top-level category, so the generated photos are easy to tell apart. */
const CATEGORY_COLOURS: Record<string, string> = {
  'tools-equipment': '#B45309',
  'cameras-photography': '#1D4ED8',
  'sound-music': '#7C3AED',
  'events-parties': '#BE185D',
  'appliances-household': '#0F766E',
  electronics: '#334155',
  furniture: '#92400E',
  'sports-outdoors': '#15803D',
  other: '#475569',
};

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).trim().length > maxChars && line) {
      lines.push(line);
      line = word;
    } else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

/** Fallback when no real photo is found: the item name on a category-coloured background. */
async function demoPhoto(title: string, colour: string, variant: number): Promise<Buffer> {
  const lines = wrap(title, 20);
  const startY = 450 - ((lines.length - 1) * 80) / 2;
  const text = lines
    .map(
      (l, i) =>
        `<text x="600" y="${startY + i * 80}" font-size="68" font-weight="700" text-anchor="middle" fill="#fff" font-family="sans-serif">${escapeXml(l)}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">
    <rect width="1200" height="900" fill="${colour}"/>
    <rect width="1200" height="900" fill="#000" opacity="${variant * 0.12}"/>
    <circle cx="1050" cy="150" r="260" fill="#fff" opacity="0.08"/>
    <circle cx="120" cy="820" r="200" fill="#fff" opacity="0.06"/>
    ${text}
    <text x="600" y="840" font-size="32" text-anchor="middle" fill="#fff" opacity="0.75" font-family="sans-serif">DEMO PHOTO ${variant + 1}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}

async function removeDemoData(): Promise<number> {
  const owners = await db.select({ id: users.id }).from(users).where(isDemoEmail);
  if (owners.length === 0) return 0;
  const ownerIds = owners.map((o) => o.id);

  const demoListings = await db
    .select({ id: listings.id })
    .from(listings)
    .where(inArray(listings.ownerId, ownerIds));
  const listingIds = demoListings.map((l) => l.id);
  const photos = listingIds.length
    ? await db
        .select({ storageKey: listingPhotos.storageKey })
        .from(listingPhotos)
        .where(inArray(listingPhotos.listingId, listingIds))
    : [];

  if (listingIds.length) await db.delete(listings).where(inArray(listings.id, listingIds));
  await db.delete(users).where(and(inArray(users.id, ownerIds), isDemoEmail));

  for (const { storageKey } of photos) {
    const keys = photoKeys(storageKey);
    await Promise.all([storage.delete(keys.full), storage.delete(keys.thumb)]);
  }
  return listingIds.length;
}

/**
 * A mix of contact preferences so every combination appears on listing pages.
 * 876-555-01xx numbers are in the range reserved for fictional use, so they reach nobody.
 */
const DEMO_CONTACTS = [
  {
    showEmail: true,
    phoneNumber: '876-555-0101',
    showPhone: true,
    whatsappNumber: '876-555-0101',
    showWhatsapp: true,
  },
  {
    showEmail: true,
    phoneNumber: null,
    showPhone: false,
    whatsappNumber: '876-555-0102',
    showWhatsapp: true,
  },
  {
    showEmail: true,
    phoneNumber: '876-555-0103',
    showPhone: true,
    whatsappNumber: null,
    showWhatsapp: false,
  },
  {
    showEmail: true,
    phoneNumber: null,
    showPhone: false,
    whatsappNumber: null,
    showWhatsapp: false,
  },
  {
    showEmail: false,
    phoneNumber: '876-555-0105',
    showPhone: true,
    whatsappNumber: '876-555-0106',
    showWhatsapp: true,
  },
];

async function createDemoOwners(): Promise<number[]> {
  const ids: number[] = [];
  for (const [index, fullName] of DEMO_OWNERS.entries()) {
    const [created] = await db
      .insert(users)
      .values({
        email: `${DEMO_EMAIL_PREFIX}${index + 1}${DEMO_EMAIL_DOMAIN}`,
        fullName,
        // Random password nobody knows: demo accounts can't be logged into.
        passwordHash: await hashPassword(randomBytes(32).toString('hex')),
        emailVerifiedAt: new Date(),
        createdAt: new Date(Date.now() - (200 + index * 90) * DAY_MS),
      })
      .$returningId();
    ids.push(created!.id);
    await db
      .insert(ownerContactSettings)
      .values({ userId: created!.id, ...DEMO_CONTACTS[index % DEMO_CONTACTS.length]! });
  }
  return ids;
}

async function addListing(
  item: DemoListing,
  index: number,
  ownerId: number,
  lookups: Lookups,
): Promise<boolean> {
  const category = lookups.categories.get(item.category);
  const parishId = lookups.parishes.get(item.parish);
  if (!category || !parishId)
    throw new Error(`Unknown category or parish in demo data: ${item.title}`);

  const now = Date.now();
  const activatedAt = new Date(now - index * 0.7 * DAY_MS - index * 3_600_000); // spread over recent weeks
  const [created] = await db
    .insert(listings)
    .values({
      ownerId,
      categoryId: category.id,
      parishId,
      slug: uniqueSlug(item.title),
      title: item.title,
      description: item.description,
      priceCents: item.price * 100,
      pricePeriod: item.period,
      area: item.area,
      pickupAvailable: true,
      deliveryAvailable: Boolean(item.delivery),
      deliveryNotes: item.delivery ?? null,
      availabilityStatus: item.availability ?? 'available',
      availabilityUpdatedAt: new Date(now - (index % 6) * DAY_MS),
      conditions: item.conditions ?? null,
      status: 'active',
      submittedAt: activatedAt,
      approvedAt: activatedAt,
      activatedAt,
      expiresAt: new Date(now + 30 * DAY_MS),
    })
    .$returningId();

  // Real photos where available; a labelled placeholder if none could be found.
  const wanted = index % 3 === 0 ? 2 : 1;
  const real = await getDemoPhotos(item.title, item.image, wanted);
  const sources = real.length ? real : [await demoPhoto(item.title, category.colour, 0)];
  for (const [variant, source] of sources.entries()) {
    const processed = await processListingPhoto(source);
    const storageKey = `listings/demo-${created!.id}-${variant}-${randomBytes(4).toString('hex')}`;
    const keys = photoKeys(storageKey);
    await storage.put(keys.full, processed.full.data, 'image/webp');
    await storage.put(keys.thumb, processed.thumb.data, 'image/webp');
    await db.insert(listingPhotos).values({
      listingId: created!.id,
      storageKey,
      width: processed.full.width,
      height: processed.full.height,
      sortOrder: variant,
    });
  }
  return real.length > 0;
}

interface Lookups {
  categories: Map<string, { id: number; colour: string }>;
  parishes: Map<string, number>;
}

async function loadLookups(): Promise<Lookups> {
  const allCategories = await db.select().from(categories);
  const byId = new Map(allCategories.map((c) => [c.id, c]));
  const categoryMap = new Map<string, { id: number; colour: string }>();
  for (const c of allCategories) {
    const root = c.parentId ? byId.get(c.parentId) : c;
    categoryMap.set(c.slug, { id: c.id, colour: CATEGORY_COLOURS[root?.slug ?? ''] ?? '#475569' });
  }
  const allParishes = await db.select().from(parishes);
  return { categories: categoryMap, parishes: new Map(allParishes.map((p) => [p.slug, p.id])) };
}

async function main() {
  if (isProduction) throw new Error('Demo data must never be loaded in production.');

  const removed = await removeDemoData();
  if (removed) logger.info(`Removed ${removed} existing demo listings`);
  if (process.argv.includes('--remove')) return;

  await seedReferenceData();
  const ownerIds = await createDemoOwners();
  const lookups = await loadLookups();
  let withRealPhotos = 0;
  for (const [index, item] of DEMO_LISTINGS.entries()) {
    if (await addListing(item, index, ownerIds[index % ownerIds.length]!, lookups))
      withRealPhotos++;
  }
  logger.info(
    `Added ${DEMO_LISTINGS.length} demo listings from ${ownerIds.length} demo owners (${withRealPhotos} with real photos)`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    logger.error({ err: error }, 'Demo seed failed');
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
