import { rateLimit, type Options } from 'express-rate-limit';
import { isTest } from '../config/env.js';

/**
 * In-memory rate limits, which is fine for a single API instance. When scaling to several
 * instances, switch to a shared store (e.g. rate-limit-mysql or Redis).
 */
function limiter(
  windowMinutes: number,
  limit: number,
  message: string,
  extra: Partial<Options> = {},
) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => isTest,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'rate_limited', message } });
    },
    ...extra,
  });
}

export const apiLimiter = limiter(1, 300, 'Too many requests. Please slow down.');

/** Login/registration: limits password guessing per IP. Successful logins don't count. */
export const authLimiter = limiter(
  15,
  10,
  'Too many attempts. Please wait 15 minutes and try again.',
  {
    skipSuccessfulRequests: true,
  },
);

/** Endpoints that send email: stops them being used to spam inboxes. */
export const emailLimiter = limiter(60, 5, 'Too many emails requested. Please try again later.');

/** Photo uploads (each is CPU-heavy to process). */
export const uploadLimiter = limiter(60, 120, 'Too many uploads. Please try again later.');

/** Chat photos: a real renter sends a few, so a low cap stops spam without getting in the way. */
export const chatPhotoLimiter = limiter(60, 20, 'Too many photos sent. Please try again later.');

/** Rental requests: plenty for genuine renters, but stops one account spamming owners. */
export const enquiryLimiter = limiter(60, 20, 'Too many requests sent. Please try again later.');

export const messageLimiter = limiter(
  10,
  120,
  'You are sending messages too quickly. Please wait a moment.',
);

export const reportLimiter = limiter(60, 20, 'Too many reports. Please try again later.');

export const wantedLimiter = limiter(60, 10, 'Too many posts. Please try again later.');
