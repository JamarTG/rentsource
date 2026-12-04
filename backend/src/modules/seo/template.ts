import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BRAND } from '@rentsource/shared';
import { env } from '../../config/env.js';

/**
 * Everything one page's <head> needs for Google and link previews (WhatsApp, Facebook, X),
 * plus a plain-HTML copy of the page's content. The app replaces that copy as soon as it
 * starts, so people see the normal site; search engines and previews read it directly.
 */
export interface PageMeta {
  status: number;
  title: string;
  description: string;
  /** Path of the one address this page should be indexed under; null for pages not to index. */
  canonical: string | null;
  /** e.g. "noindex, follow". Unset = index normally. */
  robots?: string;
  type?: 'website' | 'product';
  image?: { url: string; width?: number | null; height?: number | null; alt?: string };
  jsonLd?: object[];
  /** Already-escaped HTML. */
  body: string;
}

/** The built index.html: its hashed script and style links must reach the browser unchanged. */
const BUILT_INDEX = fileURLToPath(new URL('../../../../frontend/dist/index.html', import.meta.url));

/** Used when the website hasn't been built (tests, API-only development). */
const FALLBACK = `<!doctype html>
<html lang="en-JM">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${BRAND.name}</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

let template: string | undefined;
function loadTemplate(): string {
  template ??= existsSync(BUILT_INDEX) ? readFileSync(BUILT_INDEX, 'utf8') : FALLBACK;
  return template;
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Absolute address: photos may already be absolute (a CDN later); paths get the site's origin. */
export function absoluteUrl(pathOrUrl: string): string {
  return /^https?:\/\//.test(pathOrUrl) ? pathOrUrl : `${env.APP_URL}${pathOrUrl}`;
}

/** JSON-LD inside <script>: "<" escaped so text like "</script>" in a title can't end it. */
function jsonLdTag(data: object): string {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

const DEFAULT_IMAGE = { url: '/apple-touch-icon.png', width: 180, height: 180, alt: BRAND.name };

function headTags(page: PageMeta): string {
  const meta = (attr: 'name' | 'property', key: string, value: string | number) =>
    `<meta ${attr}="${key}" content="${escapeHtml(String(value))}" />`;
  const image = page.image ?? DEFAULT_IMAGE;
  const url = page.canonical === null ? null : absoluteUrl(page.canonical);
  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    meta('name', 'description', page.description),
    url && `<link rel="canonical" href="${escapeHtml(url)}" />`,
    page.robots && meta('name', 'robots', page.robots),
    meta('property', 'og:site_name', BRAND.name),
    meta('property', 'og:locale', 'en_JM'),
    meta('property', 'og:type', page.type ?? 'website'),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    url && meta('property', 'og:url', url),
    meta('property', 'og:image', absoluteUrl(image.url)),
    image.width && meta('property', 'og:image:width', image.width),
    image.height && meta('property', 'og:image:height', image.height),
    image.alt && meta('property', 'og:image:alt', image.alt),
    // Small square fallback image suits the compact card; real photos get the big one.
    meta('name', 'twitter:card', page.image ? 'summary_large_image' : 'summary'),
    ...(page.jsonLd ?? []).map(jsonLdTag),
  ];
  return tags.filter(Boolean).join('\n    ');
}

/** The built index.html with this page's head and content filled in. */
export function renderPage(page: PageMeta): string {
  return loadTemplate()
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+name="description"[\s\S]*?\/?>\s*/i, '')
    .replace('</head>', `  ${headTags(page)}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root">${page.body}</div>`);
}
