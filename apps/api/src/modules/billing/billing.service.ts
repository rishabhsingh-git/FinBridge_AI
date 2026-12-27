import {
  AppDataSource,
  Subscription,
  SubscriptionInterval,
  SubscriptionStatus,
  Tenant,
  User,
} from '@fin-bridge/db';
import type {
  PlanCode,
  SubscribeRequest,
  SubscriptionDto,
  SubscriptionInterval as SubscriptionIntervalType,
} from '@fin-bridge/types';
import { BadRequestError, NotFoundError } from '../../core/errors';
import { env } from '../../config/env';
import { findPlanByCode, PLAN_CODE_TO_TENANT_PLAN } from './plans';
import { isRazorpayConfigured, razorpay } from './razorpay.client';

function intervalEnum(i: SubscriptionIntervalType): SubscriptionInterval {
  return i === 'YEARLY' ? SubscriptionInterval.YEARLY : SubscriptionInterval.MONTHLY;
}

export function toSubscriptionDto(s: Subscription, opts: { tenantName?: string } = {}): SubscriptionDto {
  return {
    id: s.id,
    tenantId: s.tenantId,
    tenantName: opts.tenantName ?? undefined,
    plan: (s.plan as unknown) as PlanCode,
    planName: findPlanByCode((s.plan as unknown) as PlanCode)?.name ?? s.plan,
    razorpayPlanId: s.razorpayPlanId,
    razorpaySubscriptionId: s.razorpaySubscriptionId ?? null,
    razorpayCustomerId: s.razorpayCustomerId ?? null,
    status: s.status,
    interval: s.interval === SubscriptionInterval.YEARLY ? 'YEARLY' : 'MONTHLY',
    amount: s.amount,
    currency: s.currency,
    currentPeriodStart: s.currentPeriodStart?.toISOString() ?? null,
    currentPeriodEnd: s.currentPeriodEnd?.toISOString() ?? null,
    cancelledAt: s.cancelledAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

export const billingService = {
  /**
   * Create a Subscription row in PENDING state without any Razorpay API calls.
   * Used during firm provisioning — the firm admin pays via Razorpay Orders on
   * first login, at which point this row flips to ACTIVE.
   */
  async createLocalSubscription(params: {
    tenantId: string;
    plan: PlanCode;
    interval?: SubscriptionIntervalType;
  }): Promise<Subscription> {
    const plan = findPlanByCode(params.plan);
    if (!plan) throw new BadRequestError(`Unknown plan: ${params.plan}`);

    const intervalType = params.interval ?? 'MONTHLY';
    const amountPaise =
      (intervalType === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice) * 100;

    const tenant = await AppDataSource.getRepository(Tenant).findOne({
      where: { id: params.tenantId },
    });
    if (!tenant) throw new NotFoundError('Tenant not found');

    const periodStart = new Date();
    const periodEnd = new Date(periodStart.getTime() + 30 * 86400_000);

    const repo = AppDataSource.getRepository(Subscription);

    // Cancel any prior subscription on this tenant (one active sub per firm).
    const existing = await repo.findOne({ where: { tenantId: params.tenantId } });
    const sub = await repo.save(
      existing
        ? Object.assign(existing, {
            plan: PLAN_CODE_TO_TENANT_PLAN[plan.code],
            razorpayPlanId: '',
            razorpayCustomerId: null,
            razorpaySubscriptionId: null,
            status: SubscriptionStatus.PENDING,
            interval: intervalEnum(intervalType),
            amount: amountPaise,
            currency: 'INR',
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            cancelledAt: null,
          })
        : repo.create({
            tenantId: params.tenantId,
            plan: PLAN_CODE_TO_TENANT_PLAN[plan.code],
            razorpayPlanId: '',
            razorpayCustomerId: null,
            razorpaySubscriptionId: null,
            status: SubscriptionStatus.PENDING,
            interval: intervalEnum(intervalType),
            amount: amountPaise,
            currency: 'INR',
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
          }),
    );

    tenant.plan = PLAN_CODE_TO_TENANT_PLAN[plan.code];
    await AppDataSource.getRepository(Tenant).save(tenant);

    return sub;
  },

  async getActiveSubscriptionForTenant(tenantId: string): Promise<Subscription | null> {
    const repo = AppDataSource.getRepository(Subscription);
    const sub = await repo.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
    if (!sub) return null;
    // Lazy expiry: any ACTIVE subscription past its 1-month window flips to EXPIRED.
    if (
      sub.status === SubscriptionStatus.ACTIVE &&
      sub.currentPeriodEnd &&
      sub.currentPeriodEnd < new Date()
    ) {
      sub.status = SubscriptionStatus.EXPIRED;
      await repo.save(sub);
    }
    return sub;
  },

  async listAll(): Promise<Array<{ sub: Subscription; tenantName?: string }>> {
    const subs = await AppDataSource.getRepository(Subscription).find({
      order: { createdAt: 'DESC' },
      take: 200,
    });
    const tenants = await AppDataSource.getRepository(Tenant).find();
    const map = new Map(tenants.map((t) => [t.id, t.name]));
    return subs.map((sub) => ({ sub, tenantName: map.get(sub.tenantId) }));
  },

  async subscribe(params: {
    tenantId: string;
    actorId: string;
    body: SubscribeRequest;
  }): Promise<{ subscription: Subscription; demoMode: boolean; razorpaySubscriptionId?: string }> {
    const plan = findPlanByCode(params.body.plan);
    if (!plan) throw new BadRequestError(`Unknown plan: ${params.body.plan}`);

    const razorpayPlanId =
      params.body.interval === 'YEARLY' ? plan.razorpayYearlyPlanId : plan.razorpayMonthlyPlanId;

    if (isRazorpayConfigured() && !razorpayPlanId) {
      throw new BadRequestError(
        `Razorpay plan ID not configured for ${plan.code} / ${params.body.interval}`,
      );
    }

    const amountPaise =
      (params.body.interval === 'YEARLY' ? plan.yearlyPrice : plan.monthlyPrice) * 100;

    const tenant = await AppDataSource.getRepository(Tenant).findOne({
      where: { id: params.tenantId },
    });
    if (!tenant) throw new NotFoundError('Tenant not found');
    const actor = await AppDataSource.getRepository(User).findOne({
      where: { id: params.actorId },
    });

    const repo = AppDataSource.getRepository(Subscription);

    // Cancel any prior active subscription on this tenant.
    const existing = await repo.findOne({ where: { tenantId: params.tenantId } });
    if (existing && existing.razorpaySubscriptionId && isRazorpayConfigured()) {
      try {
        await razorpay.cancelSubscription(existing.razorpaySubscriptionId);
      } catch {
        // best-effort
      }
    }

    const customer = await razorpay.createCustomer({
      name: tenant.name,
      email: actor?.email ?? tenant.primaryContactEmail,
      contact: undefined,
      notes: { tenantId: tenant.id },
    });

    const rzpSub = await razorpay.createSubscription({
      planId: razorpayPlanId || `plan_demo_${plan.code.toLowerCase()}_${params.body.interval.toLowerCase()}`,
      customerId: customer.id,
      totalCount: params.body.interval === 'YEARLY' ? 3 : 12,
      notes: { tenantId: tenant.id, planCode: plan.code },
    });

    // Strict 1-month period start/end. Razorpay's reported window can drift
    // before the first payment so we anchor on our own creation time.
    const periodStart = new Date();
    const periodEnd = new Date(periodStart.getTime() + 30 * 86400_000);

    const sub = await repo.save(
      existing
        ? Object.assign(existing, {
            plan: PLAN_CODE_TO_TENANT_PLAN[plan.code],
            razorpayPlanId: razorpayPlanId || rzpSub.plan_id,
            razorpayCustomerId: customer.id,
            razorpaySubscriptionId: rzpSub.id,
            status: SubscriptionStatus.PENDING,
            interval: intervalEnum(params.body.interval),
            amount: amountPaise,
            currency: 'INR',
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
            cancelledAt: null,
          })
        : repo.create({
            tenantId: params.tenantId,
            plan: PLAN_CODE_TO_TENANT_PLAN[plan.code],
            razorpayPlanId: razorpayPlanId || rzpSub.plan_id,
            razorpayCustomerId: customer.id,
            razorpaySubscriptionId: rzpSub.id,
            status: SubscriptionStatus.PENDING,
            interval: intervalEnum(params.body.interval),
            amount: amountPaise,
            currency: 'INR',
            currentPeriodStart: periodStart,
            currentPeriodEnd: periodEnd,
          }),
    );

    // Mirror plan choice onto the Tenant row for quick read access.
    tenant.plan = PLAN_CODE_TO_TENANT_PLAN[plan.code];
    await AppDataSource.getRepository(Tenant).save(tenant);

    return {
      subscription: sub,
      demoMode: !isRazorpayConfigured(),
      razorpaySubscriptionId: rzpSub.id,
    };
  },

  async markActive(subscriptionId: string): Promise<void> {
    await this.setStatusById(subscriptionId, SubscriptionStatus.ACTIVE);
  },

  async setStatusById(
    subscriptionId: string,
    status: SubscriptionStatus,
  ): Promise<Subscription> {
    const repo = AppDataSource.getRepository(Subscription);
    const sub = await repo.findOne({ where: { id: subscriptionId } });
    if (!sub) throw new NotFoundError('Subscription not found');
    sub.status = status;
    if (status === SubscriptionStatus.CANCELLED) {
      sub.cancelledAt = new Date();
    }
    return repo.save(sub);
  },

  async cancel(params: { tenantId: string }): Promise<Subscription> {
    const repo = AppDataSource.getRepository(Subscription);
    const sub = await repo.findOne({ where: { tenantId: params.tenantId } });
    if (!sub) throw new NotFoundError('No subscription on this firm');
    if (sub.razorpaySubscriptionId) {
      try {
        await razorpay.cancelSubscription(sub.razorpaySubscriptionId);
      } catch {
        // best-effort
      }
    }
    sub.status = SubscriptionStatus.CANCELLED;
    sub.cancelledAt = new Date();
    await repo.save(sub);
    return sub;
  },

  async syncFromRazorpay(tenantId: string): Promise<Subscription> {
    const repo = AppDataSource.getRepository(Subscription);
    const local = await repo.findOne({
      where: { tenantId },
      order: { createdAt: 'DESC' },
    });
    if (!local) throw new NotFoundError('No subscription for this firm');
    if (!local.razorpaySubscriptionId) {
      throw new BadRequestError('Subscription has no Razorpay id');
    }
    if (!isRazorpayConfigured()) {
      local.status = SubscriptionStatus.ACTIVE;
      return repo.save(local);
    }

    const rzp = await razorpay.getSubscription(local.razorpaySubscriptionId);
    local.status = mapRazorpayStatus(rzp.status);
    if (rzp.current_start) local.currentPeriodStart = new Date(rzp.current_start * 1000);
    if (rzp.current_end) local.currentPeriodEnd = new Date(rzp.current_end * 1000);
    return repo.save(local);
  },

  /**
   * Create a Razorpay Order for the firm's current PENDING subscription.
   * Returns the order_id + amount that the frontend SDK needs to open the
   * checkout overlay. Does NOT change subscription status — that happens in
   * verifyOrderPayment after the user completes payment.
   */
  async createOrderForPendingSubscription(params: {
    tenantId: string;
  }): Promise<{
    orderId: string;
    amount: number;
    currency: string;
    keyId: string;
    demoMode: boolean;
    subscriptionId: string;
    planCode: PlanCode;
  }> {
    const repo = AppDataSource.getRepository(Subscription);
    const sub = await repo.findOne({
      where: { tenantId: params.tenantId },
      order: { createdAt: 'DESC' },
    });
    if (!sub) throw new NotFoundError('No subscription on this firm');
    if (sub.status === SubscriptionStatus.ACTIVE) {
      throw new BadRequestError('Subscription is already active');
    }

    const tenant = await AppDataSource.getRepository(Tenant).findOne({
      where: { id: params.tenantId },
    });
    if (!tenant) throw new NotFoundError('Tenant not found');

    const order = await razorpay.createOrder({
      amount: sub.amount,
      currency: sub.currency || 'INR',
      receipt: `sub_${sub.id.slice(0, 28)}`,
      notes: {
        tenantId: sub.tenantId,
        subscriptionId: sub.id,
        plan: sub.plan,
      },
    });

    // Stash the order id on the subscription so verification can correlate.
    sub.metadata = {
      ...(sub.metadata ?? {}),
      currentOrderId: order.id,
      currentOrderAt: new Date().toISOString(),
    };
    await repo.save(sub);

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: env.RAZORPAY_KEY_ID,
      demoMode: !isRazorpayConfigured(),
      subscriptionId: sub.id,
      planCode: sub.plan as PlanCode,
    };
  },

  /**
   * Verify a successful Razorpay Order payment and activate the subscription.
   * The signature is HMAC-SHA256 of "orderId|paymentId" with the API secret.
   */
  async verifyOrderPayment(params: {
    tenantId: string;
    orderId: string;
    paymentId: string;
    signature: string;
  }): Promise<Subscription> {
    const ok = razorpay.verifyOrderPaymentSignature({
      orderId: params.orderId,
      paymentId: params.paymentId,
      signature: params.signature,
    });
    if (!ok) throw new BadRequestError('Invalid Razorpay signature');

    const repo = AppDataSource.getRepository(Subscription);
    const sub = await repo.findOne({
      where: { tenantId: params.tenantId },
      order: { createdAt: 'DESC' },
    });
    if (!sub) throw new NotFoundError('No subscription on this firm');

    const expectedOrderId =
      typeof sub.metadata?.currentOrderId === 'string' ? sub.metadata.currentOrderId : null;
    if (expectedOrderId && expectedOrderId !== params.orderId) {
      throw new BadRequestError('Order does not match the current pending payment');
    }

    sub.status = SubscriptionStatus.ACTIVE;
    sub.currentPeriodStart = new Date();
    sub.currentPeriodEnd = new Date(sub.currentPeriodStart.getTime() + 30 * 86400_000);
    sub.metadata = {
      ...(sub.metadata ?? {}),
      lastPaymentId: params.paymentId,
      lastOrderId: params.orderId,
      lastPaidAt: new Date().toISOString(),
    };
    await repo.save(sub);

    return sub;
  },

  async handleWebhook(payload: {
    event?: string;
    payload?: {
      subscription?: {
        entity?: {
          id?: string;
          status?: string;
          current_start?: number;
          current_end?: number;
        };
      };
    };
  }): Promise<void> {
    const entity = payload?.payload?.subscription?.entity;
    if (!entity?.id) return;
    const repo = AppDataSource.getRepository(Subscription);
    const local = await repo.findOne({ where: { razorpaySubscriptionId: entity.id } });
    if (!local) return;
    if (entity.status) local.status = mapRazorpayStatus(entity.status);
    if (entity.current_start) local.currentPeriodStart = new Date(entity.current_start * 1000);
    if (entity.current_end) local.currentPeriodEnd = new Date(entity.current_end * 1000);
    await repo.save(local);
  },
};

function mapRazorpayStatus(s: string): SubscriptionStatus {
  switch (s.toLowerCase()) {
    case 'active':
    case 'authenticated':
      return SubscriptionStatus.ACTIVE;
    case 'pending':
    case 'created':
      return SubscriptionStatus.PENDING;
    case 'paused':
      return SubscriptionStatus.PAUSED;
    case 'halted':
      return SubscriptionStatus.HALTED;
    case 'cancelled':
      return SubscriptionStatus.CANCELLED;
    case 'completed':
      return SubscriptionStatus.COMPLETED;
    case 'expired':
      return SubscriptionStatus.EXPIRED;
    default:
      return SubscriptionStatus.PENDING;
  }
}
