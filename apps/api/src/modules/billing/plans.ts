import type { PlanCode, PlanDto } from '@fin-bridge/types';
import { TenantPlan } from '@fin-bridge/db';
import { env } from '../../config/env';

export const PLAN_CODE_TO_TENANT_PLAN: Record<PlanCode, TenantPlan> = {
  STARTER: TenantPlan.STARTER,
  GROWTH: TenantPlan.GROWTH,
  ENTERPRISE: TenantPlan.ENTERPRISE,
};

export const TENANT_PLAN_TO_PLAN_CODE: Record<TenantPlan, PlanCode> = {
  [TenantPlan.STARTER]: 'STARTER',
  [TenantPlan.GROWTH]: 'GROWTH',
  [TenantPlan.ENTERPRISE]: 'ENTERPRISE',
};

export function getPlanCatalog(): PlanDto[] {
  return [
    {
      code: 'STARTER',
      name: 'Starter',
      tagline: 'For solo bookkeepers',
      description: 'Up to 5 client companies and 200 AI extractions per month.',
      monthlyPrice: 1999,
      yearlyPrice: 19999,
      razorpayMonthlyPlanId: env.RAZORPAY_PLAN_STARTER_MONTHLY,
      razorpayYearlyPlanId: env.RAZORPAY_PLAN_STARTER_YEARLY,
      features: [
        'Up to 5 client companies',
        '200 AI extractions / month',
        'Standard accountant review',
        'Email support',
      ],
    },
    {
      code: 'GROWTH',
      name: 'Growth',
      tagline: 'Most popular',
      description: 'Up to 25 client companies, unlimited AI extractions, MIS automation.',
      monthlyPrice: 5999,
      yearlyPrice: 59999,
      razorpayMonthlyPlanId: env.RAZORPAY_PLAN_GROWTH_MONTHLY,
      razorpayYearlyPlanId: env.RAZORPAY_PLAN_GROWTH_YEARLY,
      features: [
        'Up to 25 client companies',
        'Unlimited AI extractions',
        'Side-by-side review workspace',
        'AI Copilot + anomaly detection',
        'MIS report builder',
        'Priority support',
      ],
      highlight: true,
    },
    {
      code: 'ENTERPRISE',
      name: 'Enterprise',
      tagline: 'For multi-partner firms',
      description: 'Unlimited everything, white-label, SLA, dedicated success.',
      monthlyPrice: 14999,
      yearlyPrice: 149999,
      razorpayMonthlyPlanId: env.RAZORPAY_PLAN_ENTERPRISE_MONTHLY,
      razorpayYearlyPlanId: env.RAZORPAY_PLAN_ENTERPRISE_YEARLY,
      features: [
        'Unlimited client companies',
        'Unlimited users + roles',
        'White-label branding',
        'Audit log export',
        'SOC2 ready',
        'Dedicated customer success',
        '99.9% SLA',
      ],
    },
  ];
}

export function findPlanByCode(code: PlanCode): PlanDto | undefined {
  return getPlanCatalog().find((p) => p.code === code);
}
