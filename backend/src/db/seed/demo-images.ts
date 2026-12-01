/**
 * Real photos for demo listings, from Openverse (https://openverse.org), restricted to
 * CC0 and public-domain photographs, which can be used freely without attribution.
 * Sources and licences are still recorded in demo-images/CREDITS.json.
 *
 * Downloads are cached in backend/demo-images/ (gitignored), so they're fetched once.
 */
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { logger } from '../../lib/logger.js';
import { slugify } from '../../lib/slug.js';

const CACHE_DIR = resolve(fileURLToPath(new URL('../../../', import.meta.url)), 'demo-images');
const CREDITS_FILE = join(CACHE_DIR, 'CREDITS.json');
const API = 'https://api.openverse.org/v1/images/';
const USER_AGENT = 'rentsource-dev-seed/0.1';
const MAX_DOWNLOAD_BYTES = 25 * 1024 * 1024;

interface Credit {
  file: string;
  title: string;
  creator: string | null;
  license: string;
  source: string;
  page: string;
}

interface OpenverseResult {
  url: string;
  title?: string;
  creator?: string;
  license: string;
  source: string;
  foreign_landing_url?: string;
  width?: number;
  height?: number;
}

async function loadCredits(): Promise<Record<string, Credit>> {
  try {
    return JSON.parse(await readFile(CREDITS_FILE, 'utf8')) as Record<string, Credit>;
  } catch {
    return {};
  }
}

async function search(query: string): Promise<OpenverseResult[]> {
  const params = new URLSearchParams({
    q: query,
    license: 'cc0,pdm',
    category: 'photograph',
    // Stock-photo libraries give product shots; other sources skew to historical archives.
    source: 'stocksnap,rawpixel,wikimedia',
    mature: 'false',
    page_size: '12',
  });
  const res = await fetch(`${API}?${params}`, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Openverse search failed: ${res.status}`);
  const body = (await res.json()) as { results?: OpenverseResult[] };
  // Prefer reasonably large images.
  return (body.results ?? []).filter((r) => (r.width ?? 0) >= 800);
}

/** Downloads one image, validates it really is an image, and stores a 1600px JPEG. */
async function download(result: OpenverseResult, file: string): Promise<boolean> {
  try {
    const res = await fetch(result.url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return false;
    const length = Number(res.headers.get('content-length') ?? 0);
    if (length > MAX_DOWNLOAD_BYTES) return false;
    const data = Buffer.from(await res.arrayBuffer());
    if (data.length > MAX_DOWNLOAD_BYTES) return false;
    const resized = await sharp(data, { limitInputPixels: 100_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1200, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toBuffer();
    await writeFile(join(CACHE_DIR, file), resized);
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns up to `count` real photos for a demo item (cached after the first run).
 * Returns fewer, or none, if nothing suitable is found or the network is unavailable.
 */
export async function getDemoPhotos(
  title: string,
  image: string,
  count: number,
): Promise<Buffer[]> {
  // "term#2" means: search "term" and start from the third result (hand-picked best match).
  const [query = image, skipText] = image.split('#');
  const skip = Number(skipText ?? 0);
  await mkdir(CACHE_DIR, { recursive: true });
  const base = slugify(title);
  const cached = Array.from({ length: count }, (_, i) =>
    join(CACHE_DIR, `${base}-${i}.jpg`),
  ).filter((f) => existsSync(f));
  if (cached.length > 0) return Promise.all(cached.map((f) => readFile(f)));

  let results: OpenverseResult[];
  try {
    results = await search(query);
  } catch (error) {
    logger.warn({ err: error, query }, 'Image search failed; using placeholder');
    return [];
  }

  const credits = await loadCredits();
  const photos: Buffer[] = [];
  for (const result of results.slice(skip)) {
    if (photos.length >= count) break;
    const file = `${base}-${photos.length}.jpg`;
    if (await download(result, file)) {
      credits[file] = {
        file,
        title: result.title ?? '',
        creator: result.creator ?? null,
        license: result.license,
        source: result.source,
        page: result.foreign_landing_url ?? result.url,
      };
      photos.push(await readFile(join(CACHE_DIR, file)));
    }
  }
  await writeFile(CREDITS_FILE, JSON.stringify(credits, null, 2));
  return photos;
}
