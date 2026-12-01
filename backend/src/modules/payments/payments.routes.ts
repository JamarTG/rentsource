import express, { Router } from 'express';
import { checkoutSchema, testPaymentSchema } from '@rentsource/shared';
import { badRequest } from '../../lib/errors.js';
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
