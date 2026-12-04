import { searchPath } from '@rentsource/shared';
import { isProduction } from '../../config/env.js';
import { comboKey, getInventory } from './inventory.js';
import { absoluteUrl, escapeHtml } from './template.js';

/** Google's limit per sitemap file. Past it the sitemap needs splitting (see TODO.md). */
const MAX_URLS = 50_000;

interface SitemapEntry {
  path: string;
  lastmod?: Date;
  images?: string[];
}

function urlXml({ path, lastmod, images = [] }: SitemapEntry): string {
  const parts = [`<loc>${escapeHtml(absoluteUrl(path))}</loc>`];
  if (lastmod) parts.push(`<lastmod>${lastmod.toISOString()}</lastmod>`);
  for (const image of images)
    parts.push(
      `<image:image><image:loc>${escapeHtml(absoluteUrl(image))}</image:loc></image:image>`,
    );
  return `<url>${parts.join('')}</url>`;
}

/**
 * Every page worth indexing, with when it last changed: each live listing (with its photos,
 * for Google Images) and each category / parish page that has at least one listing. Empty
 * landing pages are left out (and marked noindex) so the site isn't judged on thin pages.
 */
export async function buildSitemap(): Promise<string> {
  const inventory = await getInventory();
  const newest = inventory.lastChanged.get(comboKey());
  const entries: SitemapEntry[] = [
    { path: '/', lastmod: newest },
    { path: '/wanted' },
    { path: '/terms' },
    { path: '/privacy' },
  ];

  const categorySlugs = inventory.categories.flatMap((c) => [
    c.slug,
    ...c.children.map((ch) => ch.slug),
  ]);
  const parishSlugs = inventory.parishes.map((p) => p.slug);
  for (const category of [null, ...categorySlugs]) {
    for (const parish of [null, ...parishSlugs]) {
      if (!category && !parish) continue; // the home page, already listed
      const key = comboKey(category, parish);
      if (!inventory.counts.get(key)) continue;
      entries.push({ path: searchPath(category, parish), lastmod: inventory.lastChanged.get(key) });
    }
  }

  for (const listing of inventory.listings) {
    entries.push({
      path: `/listings/${listing.slug}`,
      lastmod: listing.updatedAt,
      images: listing.photoUrls,
    });
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries.slice(0, MAX_URLS).map(urlXml),
    '</urlset>',
  ].join('\n');
}

/**
 * Keeps crawlers out of private areas so their time goes on listings. /api and /uploads stay
 * open: Google needs them to render pages and index photos (API answers carry noindex).
 * Anything that isn't production (a staging copy) asks crawlers to stay away completely.
 */
export function robotsTxt(): string {
  if (!isProduction) return 'User-agent: *\nDisallow: /\n';
  return [
    'User-agent: *',
    'Disallow: /admin',
    'Disallow: /my/',
    'Disallow: /account',
    'Disallow: /messages',
    'Disallow: /checkout/',
    'Allow: /',
    '',
    `Sitemap: ${absoluteUrl('/sitemap.xml')}`,
    '',
  ].join('\n');
}
