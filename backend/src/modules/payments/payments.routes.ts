import express, { Router } from 'express';
import { checkoutSchema, testPaymentSchema } from '@rentsource/shared';
import { env } from '../../config/env.js';
import { badRequest } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { parseInput, routeId } from '../../lib/validation.js';
import { currentUser, requireAuth, requireVerifiedEmail } from '../../middleware/auth.js';
import * as paymentsService from './payments.service.js';

export const webhooksRouter = Router();

webhooksRouter.post(
  '/:provider',
  express.raw({ type: '*/*', limit: '256kb' }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body)) throw badRequest('Expected a raw body.');
    const provider = String(req.params.provider);
    const result = await paymentsService.handleWebhook(provider, req.body, req.headers);
    res.json({ received: true, duplicate: result.duplicate });
  },
);

export const checkoutRouter = Router();

/** Whether online payments are switched on, so the site only offers paid extras when they are. */
checkoutRouter.get('/payments/status', (_req, res) => {
  res.json({ enabled: paymentsService.paymentsEnabled() });
});

/**
 * WiPay sends the owner's browser here after checkout. Bad or unknown responses still land
 * the owner somewhere sensible: their orders, where the payment shows as not completed.
 */
checkoutRouter.get('/payments/wipay/return', async (req, res) => {
  let orderId: number | null = null;
  try {
    ({ orderId } = await paymentsService.handleWipayReturn(req.query));
  } catch (error) {
    logger.warn({ err: error }, 'WiPay return could not be applied');
  }
  res.redirect(303, `${env.APP_URL}${orderId ? `/checkout/orders/${orderId}` : '/my/listings'}`);
});

checkoutRouter.post(
  '/my/listings/:id/checkout',
  requireAuth,
  requireVerifiedEmail,
  async (req, res) => {
    const { packageIds } = parseInput(checkoutSchema, req.body);
    res
      .status(201)
      .json(
        await paymentsService.createCheckout(currentUser(req), routeId(req.params.id), packageIds),
      );
  },
);

checkoutRouter.get('/my/orders', requireAuth, async (req, res) => {
  res.json({ orders: await paymentsService.listOwnOrders(currentUser(req)) });
});

checkoutRouter.get('/my/orders/:id', requireAuth, async (req, res) => {
  res.json({ order: await paymentsService.getOwnOrder(currentUser(req), routeId(req.params.id)) });
});

const reference = (value: unknown) => {
  const text = String(value);
  if (!/^pay_[0-9a-f]{32}$/.test(text)) throw badRequest('Invalid payment reference.');
  return text;
};

checkoutRouter.get('/payments/test/:reference', requireAuth, async (req, res) => {
  res.json(
    await paymentsService.getTestCheckout(currentUser(req), reference(req.params.reference)),
  );
});

checkoutRouter.post('/payments/test/:reference', requireAuth, async (req, res) => {
  const { outcome } = parseInput(testPaymentSchema, req.body);
  res.json(
    await paymentsService.completeTestPayment(
      currentUser(req),
      reference(req.params.reference),
      outcome,
    ),
  );
});
