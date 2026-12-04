import express, { Router } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { loadSession } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { originCheck } from './middleware/originCheck.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { uploadRoot, UPLOADS_URL_PREFIX } from './lib/storage.js';
import { accountRouter } from './modules/account/account.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { enquiriesRouter } from './modules/enquiries/enquiries.routes.js';
import { listingsRouter } from './modules/listings/listings.routes.js';
import { myListingsRouter } from './modules/listings/my-listings.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { catalogRouter } from './modules/catalog/catalog.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { packagesRouter } from './modules/payments/packages.routes.js';
import { checkoutRouter, webhooksRouter } from './modules/payments/payments.routes.js';
import { messagesRouter } from './modules/messages/messages.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { wantedRouter } from './modules/wanted/wanted.routes.js';
import { savedSearchesRouter } from './modules/saved-searches/saved-searches.routes.js';
import { favouritesRouter } from './modules/favourites/favourites.routes.js';
import { seoRouter } from './modules/seo/seo.routes.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  // Website pages (with their search-engine <head>), robots.txt and the sitemap. Before helmet:
  // its strict API security policy would block the website's own scripts and Google sign-in.
  app.use(seoRouter);
  app.use(helmet());

  const api = Router();
  api.use('/health', healthRouter);
  api.use('/payments/webhooks', webhooksRouter);
  api.use(apiLimiter);
  api.use(express.json({ limit: '100kb' }));
  api.use(cookieParser());
  api.use(originCheck);
  api.use(loadSession);
  api.use((_req, res, next) => {
    // API responses are per-user unless a route says otherwise.
    res.set('Cache-Control', 'no-store');
    // Raw data, not pages: keep it out of search results (crawlers may still fetch it to
    // render pages, which is why robots.txt doesn't block /api).
    res.set('X-Robots-Tag', 'noindex');
    next();
  });

  api.use('/auth', authRouter);
  api.use('/account', accountRouter);
  api.use('/listings', listingsRouter);
  api.use('/my/listings', myListingsRouter);
  api.use('/packages', packagesRouter);
  api.use('/my/saved-searches', savedSearchesRouter);
  api.use('/my/favourites', favouritesRouter);
  api.use('/admin', adminRouter);
  api.use('/', checkoutRouter);
  api.use('/', messagesRouter);
  api.use('/', reportsRouter);
  api.use('/', wantedRouter);
  api.use('/', enquiriesRouter);
  api.use('/', catalogRouter);

  app.use('/api', api);

  // Uploaded photos. File names are random and never reused, so they can be cached forever.
  // Chat photos are private to the people in the chat: never in search results.
  app.use(`${UPLOADS_URL_PREFIX}/chat`, (_req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, noimageindex');
    next();
  });
  app.use(
    UPLOADS_URL_PREFIX,
    express.static(uploadRoot, { immutable: true, maxAge: '365d', index: false, dotfiles: 'deny' }),
  );
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
