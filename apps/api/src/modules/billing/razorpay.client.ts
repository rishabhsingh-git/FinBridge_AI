import axios, { type AxiosInstance } from 'axios';
import * as crypto from 'crypto';
import { env } from '../../config/env';
import { logger } from '../../config/logger';

/**
 * Lightweight Razorpay REST client. We avoid the official SDK to keep the
 * dependency surface small. When the key/secret are unset we fall back to a
 * deterministic demo mode so the rest of the app keeps working.
 */

export interface RazorpayCustomer {
  id: string;
  name?: string;
  email?: string;
  contact?: string;
}

export interface RazorpaySubscription {
  id: string;
  plan_id: string;
  customer_id?: string;
  status: string;
  current_start?: number;
  current_end?: number;
  short_url?: string;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt?: string;
  status: string;
  created_at?: number;
  notes?: Record<string, string>;
}

export const isRazorpayConfigured = (): boolean =>
  !!env.RAZORPAY_KEY_ID && !!env.RAZORPAY_KEY_SECRET;

/** `test` = rzp_test_* keys (Razorpay test mode). `live` = rzp_live_* (production). */
export function getRazorpayMode(): 'test' | 'live' | 'demo' {
  if (!isRazorpayConfigured()) return 'demo';
  return env.RAZORPAY_KEY_ID.startsWith('rzp_live_') ? 'live' : 'test';
}

function client(): AxiosInstance {
  return axios.create({
    baseURL: 'https://api.razorpay.com/v1',
    timeout: 15_000,
    auth: { username: env.RAZORPAY_KEY_ID, password: env.RAZORPAY_KEY_SECRET },
    headers: { 'Content-Type': 'application/json' },
  });
}

export const razorpay = {
  async createCustomer(params: {
    name: string;
    email?: string;
    contact?: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayCustomer> {
    if (!isRazorpayConfigured()) {
      return { id: `cust_demo_${crypto.randomUUID().slice(0, 12)}`, ...params };
    }
    const res = await client().post<RazorpayCustomer>('/customers', {
      name: params.name,
      email: params.email,
      contact: params.contact,
      notes: params.notes,
      fail_existing: 0,
    });
    return res.data;
  },

  async createSubscription(params: {
    planId: string;
    customerId?: string;
    totalCount?: number;
    notes?: Record<string, string>;
  }): Promise<RazorpaySubscription> {
    if (!isRazorpayConfigured()) {
      return {
        id: `sub_demo_${crypto.randomUUID().slice(0, 12)}`,
        plan_id: params.planId,
        customer_id: params.customerId,
        status: 'created',
        current_start: Math.floor(Date.now() / 1000),
        current_end: Math.floor((Date.now() + 30 * 86400_000) / 1000),
      };
    }
    const res = await client().post<RazorpaySubscription>('/subscriptions', {
      plan_id: params.planId,
      customer_notify: 1,
      total_count: params.totalCount ?? 12,
      notes: params.notes,
    });
    return res.data;
  },

  async getSubscription(subscriptionId: string): Promise<RazorpaySubscription> {
    if (!isRazorpayConfigured()) {
      return {
        id: subscriptionId,
        plan_id: '',
        status: 'active',
        current_start: Math.floor(Date.now() / 1000),
        current_end: Math.floor((Date.now() + 30 * 86400_000) / 1000),
      };
    }
    const res = await client().get<RazorpaySubscription>(`/subscriptions/${subscriptionId}`);
    return res.data;
  },

  async cancelSubscription(subscriptionId: string): Promise<RazorpaySubscription> {
    if (!isRazorpayConfigured()) {
      return {
        id: subscriptionId,
        plan_id: '',
        status: 'cancelled',
      };
    }
    const res = await client().post<RazorpaySubscription>(
      `/subscriptions/${subscriptionId}/cancel`,
      { cancel_at_cycle_end: 0 },
    );
    return res.data;
  },

  async createOrder(params: {
    amount: number; // in paise
    currency?: string;
    receipt?: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayOrder> {
    if (!isRazorpayConfigured()) {
      return {
        id: `order_demo_${crypto.randomUUID().slice(0, 14)}`,
        amount: params.amount,
        currency: params.currency ?? 'INR',
        receipt: params.receipt,
        status: 'created',
        created_at: Math.floor(Date.now() / 1000),
        notes: params.notes,
      };
    }
    const res = await client().post<RazorpayOrder>('/orders', {
      amount: params.amount,
      currency: params.currency ?? 'INR',
      receipt: params.receipt,
      notes: params.notes,
      payment_capture: 1,
    });
    return res.data;
  },

  /**
   * Verify a Razorpay payment signature for an Order checkout.
   * HMAC-SHA256 of `orderId|paymentId` with the API secret.
   */
  verifyOrderPaymentSignature(params: {
    orderId: string;
    paymentId: string;
    signature: string;
  }): boolean {
    if (!isRazorpayConfigured()) {
      // Demo mode: trust the caller (no signature to verify).
      return params.signature === 'demo_signature' || params.orderId.startsWith('order_demo_');
    }
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
      .update(`${params.orderId}|${params.paymentId}`)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(params.signature));
    } catch {
      return false;
    }
  },

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    if (!env.RAZORPAY_WEBHOOK_SECRET) {
      logger.warn('Razorpay webhook secret is unset; rejecting webhook');
      return false;
    }
    const expected = crypto
      .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
      .update(rawBody)
      .digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
    } catch {
      return false;
    }
  },
};
