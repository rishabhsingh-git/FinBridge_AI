import { Router } from 'express';
import { z } from 'zod';
import { AuditAction, SubscriptionStatus, UserRole } from '@fin-bridge/db';
import { asyncHandler, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { ForbiddenError, NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';
import { env } from '../../config/env';
import { getPlanCatalog } from './plans';
import { billingService, toSubscriptionDto } from './billing.service';
import { getRazorpayMode, isRazorpayConfigured, razorpay } from './razorpay.client';

const router: Router = Router();

router.get(
  '/plans',
  requireAuth,
  asyncHandler(async (_req, res) => {
    ok(res, {
      plans: getPlanCatalog(),
      demoMode: !isRazorpayConfigured(),
      razorpayKeyId: env.RAZORPAY_KEY_ID || null,
      razorpayMode: getRazorpayMode(),
    });
  }),
);

router.get(
  '/subscription',
  requireAuth,
  asyncHandler(async (req, res) => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new ForbiddenError('No tenant on user');
    const sub = await billingService.getActiveSubscriptionForTenant(tenantId);
    ok(res, sub ? toSubscriptionDto(sub) : null);
  }),
);

const subscribeSchema = z.object({
  plan: z.enum(['STARTER', 'GROWTH', 'ENTERPRISE']),
  interval: z.enum(['MONTHLY', 'YEARLY']),
});

router.post(
  '/subscribe',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN, UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = subscribeSchema.parse(req.body);
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new ForbiddenError('No tenant on user');
    const result = await billingService.subscribe({
      tenantId,
      actorId: req.user!.sub,
      body,
    });
    await audit({
      tenantId,
      actorId: req.user!.sub,
      action: AuditAction.SUBSCRIBE,
      entity: 'Subscription',
      entityId: result.subscription.id,
      metadata: { plan: body.plan, interval: body.interval, demoMode: result.demoMode },
    });

    // In demo mode, also flip the subscription to ACTIVE so the UI reflects
    // the upgrade without round-tripping through Razorpay webhooks.
    if (result.demoMode) {
      await billingService.markActive(result.subscription.id);
    }

    const refreshed = await billingService.getActiveSubscriptionForTenant(tenantId);
    ok(res, {
      subscription: refreshed ? toSubscriptionDto(refreshed) : toSubscriptionDto(result.subscription),
      razorpay:
        !result.demoMode && env.RAZORPAY_KEY_ID
          ? {
              keyId: env.RAZORPAY_KEY_ID,
              subscriptionId: result.razorpaySubscriptionId!,
            }
          : undefined,
      demoMode: result.demoMode,
    });
  }),
);

const cancelSchema = z.object({ reason: z.string().max(500).optional() });

router.post(
  '/sync',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new ForbiddenError('No tenant on user');
    const sub = await billingService.syncFromRazorpay(tenantId);
    ok(res, toSubscriptionDto(sub));
  }),
);

router.get(
  '/checkout',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new ForbiddenError('No tenant on user');
    if (!isRazorpayConfigured()) {
      ok(res, { demoMode: true, razorpay: null });
      return;
    }
    const sub = await billingService.getActiveSubscriptionForTenant(tenantId);
    if (!sub?.razorpaySubscriptionId) {
      throw new NotFoundError('No pending Razorpay subscription — choose a plan first');
    }
    ok(res, {
      demoMode: false,
      razorpay: {
        keyId: env.RAZORPAY_KEY_ID,
        subscriptionId: sub.razorpaySubscriptionId,
      },
    });
  }),
);

router.post(
  '/cancel',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN, UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = cancelSchema.parse(req.body ?? {});
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new ForbiddenError('No tenant on user');
    const sub = await billingService.cancel({ tenantId });
    await audit({
      tenantId,
      actorId: req.user!.sub,
      action: AuditAction.CANCEL,
      entity: 'Subscription',
      entityId: sub.id,
      metadata: { reason: body.reason },
    });
    ok(res, toSubscriptionDto(sub));
  }),
);

const adminStatusSchema = z.object({
  status: z.enum([
    'CREATED',
    'PENDING',
    'ACTIVE',
    'PAUSED',
    'HALTED',
    'CANCELLED',
    'COMPLETED',
    'EXPIRED',
  ]),
});

router.patch(
  '/admin/subscriptions/:id',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = adminStatusSchema.parse(req.body);
    const sub = await billingService.setStatusById(
      routeParam(req.params.id),
      body.status as SubscriptionStatus,
    );
    ok(res, toSubscriptionDto(sub));
  }),
);

// ============ Razorpay Order checkout (real SDK overlay flow) ============

router.post(
  '/payments/create-order',
  requireAuth,
  asyncHandler(async (req, res) => {
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new ForbiddenError('No tenant on user');
    const order = await billingService.createOrderForPendingSubscription({ tenantId });
    ok(res, order);
  }),
);

const verifySchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
  signature: z.string().min(1),
});

router.post(
  '/payments/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = verifySchema.parse(req.body);
    const tenantId = req.user!.tenantId;
    if (!tenantId) throw new ForbiddenError('No tenant on user');
    const sub = await billingService.verifyOrderPayment({
      tenantId,
      orderId: body.orderId,
      paymentId: body.paymentId,
      signature: body.signature,
    });
    await audit({
      tenantId,
      actorId: req.user!.sub,
      action: AuditAction.SUBSCRIBE,
      entity: 'Subscription',
      entityId: sub.id,
      metadata: { orderId: body.orderId, paymentId: body.paymentId },
    });
    ok(res, toSubscriptionDto(sub));
  }),
);

router.get(
  '/admin/subscriptions',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (_req, res) => {
    const rows = await billingService.listAll();
    ok(
      res,
      rows.map(({ sub, tenantName }) =>
        toSubscriptionDto(sub, { tenantName }),
      ),
    );
  }),
);

// Webhook — raw body is captured by express.json verify hook in app.ts
router.post(
  '/webhook',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-razorpay-signature'] as string | undefined;
    const raw = (req as unknown as { rawBody?: string }).rawBody ?? '';
    if (!signature || !razorpay.verifyWebhookSignature(raw, signature)) {
      res.status(400).json({ ok: false, error: { code: 'INVALID_SIGNATURE', message: 'bad signature' } });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      res.status(400).json({ ok: false, error: { code: 'BAD_JSON', message: 'invalid body' } });
      return;
    }
    await billingService.handleWebhook(parsed as Parameters<typeof billingService.handleWebhook>[0]);
    ok(res, { received: true });
  }),
);

export default router;
