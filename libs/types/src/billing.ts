export type SubscriptionStatus =
  | 'CREATED'
  | 'PENDING'
  | 'ACTIVE'
  | 'PAUSED'
  | 'HALTED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'EXPIRED';

export type SubscriptionInterval = 'MONTHLY' | 'YEARLY';

export type PlanCode = 'STARTER' | 'GROWTH' | 'ENTERPRISE';

export interface PlanDto {
  code: PlanCode;
  name: string;
  tagline: string;
  description: string;
  /** Monthly amount in INR (rupees, not paise) — UI display. */
  monthlyPrice: number;
  yearlyPrice: number;
  /** Razorpay plan IDs as configured in dashboard; empty string when in demo mode. */
  razorpayMonthlyPlanId: string;
  razorpayYearlyPlanId: string;
  features: string[];
  highlight?: boolean;
}

export interface SubscriptionDto {
  id: string;
  tenantId: string;
  tenantName?: string;
  plan: PlanCode;
  planName?: string;
  razorpayPlanId: string;
  razorpaySubscriptionId?: string | null;
  razorpayCustomerId?: string | null;
  status: SubscriptionStatus;
  interval: SubscriptionInterval;
  /** Stored in paise; UI should divide by 100. */
  amount: number;
  currency: string;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubscribeRequest {
  plan: PlanCode;
  interval: SubscriptionInterval;
}

export interface SubscribeResponse {
  subscription: SubscriptionDto;
  /** Razorpay-hosted checkout details — present only when not in demo mode. */
  razorpay?: {
    keyId: string;
    subscriptionId: string;
  };
  demoMode: boolean;
}

export interface CancelSubscriptionRequest {
  reason?: string;
}

export interface BillingPlansResponse {
  plans: PlanDto[];
  demoMode: boolean;
  razorpayKeyId: string | null;
  razorpayMode: 'test' | 'live' | 'demo';
}

export interface RazorpayCheckoutConfig {
  keyId: string;
  subscriptionId: string;
}

export interface BillingCheckoutResponse {
  demoMode: boolean;
  razorpay: RazorpayCheckoutConfig | null;
}

export interface CreatePaymentOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  demoMode: boolean;
  subscriptionId: string;
  planCode: PlanCode;
}

export interface VerifyPaymentRequest {
  orderId: string;
  paymentId: string;
  signature: string;
}
