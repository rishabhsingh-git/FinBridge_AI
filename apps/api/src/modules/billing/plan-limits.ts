import type { PlanCode } from '@fin-bridge/types';

export interface PlanUsageLimits {
  maxCompanies: number;
  maxExtractionsPerMonth: number;
  maxStorageGb: number;
}

/** -1 means unlimited */
export const PLAN_USAGE_LIMITS: Record<PlanCode, PlanUsageLimits> = {
  STARTER: { maxCompanies: 5, maxExtractionsPerMonth: 200, maxStorageGb: 10 },
  GROWTH: { maxCompanies: 25, maxExtractionsPerMonth: -1, maxStorageGb: 100 },
  ENTERPRISE: { maxCompanies: -1, maxExtractionsPerMonth: -1, maxStorageGb: 1000 },
};

export function limitsForPlan(plan: PlanCode): PlanUsageLimits {
  return PLAN_USAGE_LIMITS[plan];
}
