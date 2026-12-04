import { Router, type Request, type Response } from 'express';
import { listingSearchSchema, searchPath } from '@rentsource/shared';
import { isTest } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { listingPage, notFoundPage, searchPage, simplePage } from './pages.js';
import { buildSitemap, robotsTxt } from './sitemap.js';
import { renderPage, type PageMeta } from './template.js';

/**
 * The website's pages, sent with their own title, description, share preview, structured
 * data and readable content (see template.ts). Caddy sends here every address that isn't a
 * file of the built site; the app then takes over in the browser as before.
 */
export const seoRouter = Router();

const SLUG = /^[a-z0-9-]{1,160}$/;

/** Filters that make a search page a one-off result rather than a landing page. */
const NARROWING_KEYS = [
  'q',
  'minPrice',
  'maxPrice',
  'period',
  'available',
  'delivery',
  'pickup',
  'new',
  'sort',
] as const;

// ---- A short cache of finished pages, so crawl bursts and shared links stay cheap ------------

const PAGE_TTL_MS = 60_000;
const PAGE_CACHE_MAX = 1000;
const pageCache = new Map<string, { at: number; html: string; status: number }>();

async function sendPage(req: Request, res: Response, build: () => Promise<PageMeta> | PageMeta) {
  const key = req.originalUrl;
  const hit = isTest ? undefined : pageCache.get(key);
  let html: string;
  let status: number;
  if (hit && Date.now() - hit.at < PAGE_TTL_MS) {
    ({ html, status } = hit);
  } else {
    try {
      const page = await build();
      html = renderPage(page);
      status = page.status;
    } catch (error) {
      // The app still works in the browser; Google is told to come back later.
      logger.error({ err: error, url: key }, 'Could not build page for search engines');
      html = renderPage({
        ...simplePage(req.path, 'Rent items across Jamaica', 'Rent items across Jamaica.', {
          index: false,
        }),
        status: 503,
      });
      status = 503;
    }
    if (status !== 503) {
      if (pageCache.size >= PAGE_CACHE_MAX) pageCache.delete(pageCache.keys().next().value!);
      pageCache.set(key, { at: Date.now(), html, status });
    }
  }
  if (status === 503) res.set('Retry-After', '120');
  res.status(status).type('html').set('Cache-Control', 'no-cache').send(html);
}

// ---- robots.txt and sitemap -------------------------------------------------------------

seoRouter.get('/robots.txt', (_req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600').send(robotsTxt());
});

seoRouter.get('/sitemap.xml', async (_req, res) => {
  res
    .type('application/xml')
    .set('Cache-Control', 'public, max-age=600')
    .send(await buildSitemap());
});

// ---- Search and landing pages -----------------------------------------------------------

/**
 * Home, /rent/:category, /rent/in/:parish and /rent/:category/:parish. Old-style
 * ?category= / ?parish= addresses move permanently to the clean form, so links shared before
 * still count towards the right page.
 */
function searchHandler(pathParams: (req: Request) => { category?: string; parish?: string }) {
  return async (req: Request, res: Response) => {
    const { category, parish } = pathParams(req);
    if ((category && !SLUG.test(category)) || (parish && !SLUG.test(parish)))
      return sendPage(req, res, () => notFoundPage());

    const query = new URLSearchParams(req.originalUrl.split('?')[1] ?? '');
    if (query.has('category') || query.has('parish')) {
      const target = searchPath(category ?? query.get('category'), parish ?? query.get('parish'));
      query.delete('category');
      query.delete('parish');
      const rest = query.toString();
      return res.redirect(301, rest ? `${target}?${rest}` : target);
    }

    const parsed = listingSearchSchema.safeParse(Object.fromEntries(query));
    const filtered = !parsed.success || NARROWING_KEYS.some((key) => query.get(key));
    const page = parsed.success ? (parsed.data.page ?? 1) : 1;
    return sendPage(req, res, () => searchPage({ category, parish, page, filtered }));
  };
}

seoRouter.get(
  '/',
  searchHandler(() => ({})),
);
seoRouter.get(
  '/rent/in/:parish',
  searchHandler((req) => ({ parish: String(req.params.parish) })),
);
seoRouter.get(
  '/rent/:category',
  searchHandler((req) => ({ category: String(req.params.category) })),
);
seoRouter.get(
  '/rent/:category/:parish',
  searchHandler((req) => ({
    category: String(req.params.category),
    parish: String(req.params.parish),
  })),
);

// ---- Listings ----------------------------------------------------------------------------

seoRouter.get('/listings/:slug', (req, res) => {
  const slug = String(req.params.slug);
  return sendPage(req, res, () => (SLUG.test(slug) ? listingPage(slug) : notFoundPage()));
});

// ---- Fixed pages -------------------------------------------------------------------------

const FIXED: Record<string, [heading: string, description: string, index: boolean]> = {
  '/wanted': [
    'Wanted: items people want to rent in Jamaica',
    'See what people across Jamaica are looking to rent, and offer yours. Post a request for free if you can’t find what you need.',
    true,
  ],
  '/terms': ['Terms of use', 'The terms for using RentSource, Jamaica’s rental marketplace.', true],
  '/privacy': [
    'Privacy policy',
    'How RentSource collects, uses and protects your personal information.',
    true,
  ],
  '/login': ['Sign in', 'Sign in to RentSource to message owners and manage your listings.', false],
  '/register': [
    'Create an account',
    'Join RentSource to rent or list items across Jamaica.',
    false,
  ],
  '/forgot-password': [
    'Reset your password',
    'Get a link to reset your RentSource password.',
    false,
  ],
  '/reset-password': ['Choose a new password', 'Set a new RentSource password.', false],
  '/keep-listings-up': ['Keep your listings up', 'Keep your RentSource listings fresh.', false],
  '/verify-email': ['Confirm your email', 'Confirm your email address for RentSource.', false],
  '/wanted/new': ['Post a wanted request', 'Tell owners in Jamaica what you want to rent.', false],
};

for (const [path, [heading, description, index]] of Object.entries(FIXED)) {
  seoRouter.get(path, (req, res) =>
    sendPage(req, res, () => simplePage(path, heading, description, { index })),
  );
}

/** Signed-in areas: real pages, but nothing for search engines. */
const PRIVATE = /^\/(my|account|admin|messages|checkout|welcome)(\/|$)/;

seoRouter.get('/wanted/:id', (req, res) =>
  // Short-lived, one-line posts: useful to visitors, too thin to help the site in Google.
  sendPage(req, res, () =>
    simplePage(req.path, 'Wanted to rent', 'Someone in Jamaica is looking to rent this item.', {
      index: false,
    }),
  ),
);

seoRouter.get('/{*rest}', (req, res, next) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
  if (PRIVATE.test(req.path))
    return sendPage(req, res, () =>
      simplePage(req.path, 'Your account', 'Your RentSource account.', { index: false }),
    );
  return sendPage(req, res, () => notFoundPage());
});
