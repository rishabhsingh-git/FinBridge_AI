'use client';

import type {
  BillingCheckoutResponse,
  BillingPlansResponse,
  CreatePaymentOrderResponse,
  SubscribeRequest,
  SubscribeResponse,
  SubscriptionDto,
  VerifyPaymentRequest,
} from '@fin-bridge/types';
import { apiGet, apiPatch, apiPost } from './api-client';

export const billingApi = {
  plans: () => apiGet<BillingPlansResponse>('/billing/plans'),

  currentSubscription: () =>
    apiGet<SubscriptionDto | null>('/billing/subscription'),

  subscribe: (body: SubscribeRequest) =>
    apiPost<SubscribeResponse, SubscribeRequest>('/billing/subscribe', body),

  syncSubscription: () => apiPost<SubscriptionDto, Record<string, never>>('/billing/sync', {}),

  checkoutResume: () => apiGet<BillingCheckoutResponse>('/billing/checkout'),

  cancel: (reason?: string) =>
    apiPost<SubscriptionDto, { reason?: string }>('/billing/cancel', { reason }),

  allSubscriptions: () =>
    apiGet<SubscriptionDto[]>('/billing/admin/subscriptions'),

  setSubscriptionStatus: (id: string, status: SubscriptionDto['status']) =>
    apiPatch<SubscriptionDto, { status: SubscriptionDto['status'] }>(
      `/billing/admin/subscriptions/${id}`,
      { status },
    ),

  createOrder: () =>
    apiPost<CreatePaymentOrderResponse, Record<string, never>>('/billing/payments/create-order', {}),

  verifyPayment: (body: VerifyPaymentRequest) =>
    apiPost<SubscriptionDto, VerifyPaymentRequest>('/billing/payments/verify', body),
};

export function loadRazorpayScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if ((window as RazorpayWindow).Razorpay) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Razorpay checkout'));
    document.body.appendChild(script);
  });
}

type RazorpayWindow = Window & {
  Razorpay?: new (options: RazorpayCheckoutOptions | RazorpayOrderCheckoutOptions) => {
    open: () => void;
  };
};

interface RazorpayCheckoutOptions {
  key: string;
  subscription_id: string;
  name: string;
  description?: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: {
    razorpay_payment_id: string;
    razorpay_subscription_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    confirm_close?: boolean;
  };
}

interface RazorpayOrderCheckoutOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description?: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void;
  modal?: {
    ondismiss?: () => void;
    escape?: boolean;
    confirm_close?: boolean;
  };
}

/**
 * Opens Razorpay subscription checkout (test keys → test mode UI; live keys → production).
 */
export function openRazorpayCheckout(params: {
  keyId: string;
  subscriptionId: string;
  companyName: string;
  userEmail: string;
  userName?: string;
  onSuccess: () => void | Promise<void>;
  onDismiss?: () => void;
  onError: (err: string) => void;
}): void {
  const Razorpay = (window as RazorpayWindow).Razorpay;
  if (!Razorpay) {
    params.onError('Razorpay checkout script not loaded');
    return;
  }

  const options: RazorpayCheckoutOptions = {
    key: params.keyId,
    subscription_id: params.subscriptionId,
    name: params.companyName || 'FinBridge',
    description: 'Firm subscription',
    prefill: {
      name: params.userName,
      email: params.userEmail,
    },
    theme: { color: '#6366f1' },
    handler: (response) => {
      void (async () => {
        try {
          await params.onSuccess();
        } catch {
          params.onError('Payment received but sync failed — use Refresh status');
        }
      })();
    },
    modal: {
      ondismiss: params.onDismiss,
      escape: true,
      confirm_close: true,
    },
  };

  const checkout = new Razorpay(options);
  checkout.open();
}

/**
 * Opens the Razorpay SDK overlay for a one-time Order payment. The handler
 * fires with the order_id + payment_id + signature, which the caller must
 * forward to the backend `/billing/payments/verify` endpoint.
 */
export function openRazorpayOrderCheckout(params: {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  planName: string;
  userEmail: string;
  userName?: string;
  onSuccess: (response: {
    orderId: string;
    paymentId: string;
    signature: string;
  }) => void | Promise<void>;
  onDismiss?: () => void;
  onError: (err: string) => void;
}): void {
  const Razorpay = (window as RazorpayWindow).Razorpay;
  if (!Razorpay) {
    params.onError('Razorpay checkout script not loaded');
    return;
  }

  const options: RazorpayOrderCheckoutOptions = {
    key: params.keyId,
    order_id: params.orderId,
    amount: params.amount,
    currency: params.currency,
    name: 'FinBridge',
    description: `${params.planName} plan · 1-month subscription`,
    prefill: {
      name: params.userName,
      email: params.userEmail,
    },
    theme: { color: '#6366f1' },
    handler: (response) => {
      void (async () => {
        try {
          await params.onSuccess({
            orderId: response.razorpay_order_id,
            paymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
        } catch (e) {
          params.onError(
            e instanceof Error ? e.message : 'Payment received but verification failed',
          );
        }
      })();
    },
    modal: {
      ondismiss: params.onDismiss,
      escape: true,
      confirm_close: true,
    },
  };

  const checkout = new Razorpay(options);
  checkout.open();
}
