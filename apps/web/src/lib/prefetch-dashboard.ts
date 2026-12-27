import type { QueryClient } from '@tanstack/react-query';
import type { UserRole } from '@fin-bridge/types';
import { ROLES } from '@fin-bridge/types';
import { dashboardApi } from './dashboard-api';

export function prefetchDashboardForRole(
  queryClient: QueryClient,
  role: UserRole,
): void {
  const map: Partial<Record<UserRole, () => Promise<unknown>>> = {
    [ROLES.PLATFORM_ADMIN]: dashboardApi.platform,
    [ROLES.FIRM_ADMIN]: dashboardApi.firm,
    [ROLES.ACCOUNTANT]: dashboardApi.accountant,
    [ROLES.COMPANY_ADMIN]: dashboardApi.company,
    [ROLES.COMPANY_USER]: dashboardApi.company,
  };

  const fn = map[role];
  if (!fn) return;

  const key =
    role === ROLES.PLATFORM_ADMIN
      ? 'platform'
      : role === ROLES.FIRM_ADMIN
        ? 'firm'
        : role === ROLES.ACCOUNTANT
          ? 'accountant'
          : 'company';

  void queryClient.prefetchQuery({
    queryKey: ['dashboard', key],
    queryFn: fn,
    staleTime: 60_000,
  });
}
