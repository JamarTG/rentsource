import { randomBytes } from 'node:crypto';

/** "Honda 6500W Generator!" -> "honda-6500w-generator" */
export function slugify(text: string, maxLength = 60): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
}

/** Readable, unique-enough slug: "honda-6500w-generator-k3x9qa". The suffix avoids collisions. */
export function uniqueSlug(text: string): string {
  const suffix = randomBytes(4).readUInt32BE().toString(36).padStart(6, '0').slice(0, 6);
  const base = slugify(text);
  return base ? `${base}-${suffix}` : suffix;
}
