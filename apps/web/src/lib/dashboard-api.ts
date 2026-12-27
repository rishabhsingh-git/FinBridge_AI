'use client';

import type {
  AccountantDashboard,
  CompanyDashboard,
  FirmDashboard,
  PlatformDashboard,
} from '@fin-bridge/types';
import { apiGet } from './api-client';

export const dashboardApi = {
  platform: () => apiGet<PlatformDashboard>('/dashboard/platform'),
  firm: () => apiGet<FirmDashboard>('/dashboard/firm'),
  company: () => apiGet<CompanyDashboard>('/dashboard/company'),
  accountant: (companyId?: string) => {
    const q = companyId ? `?companyId=${companyId}` : '';
    return apiGet<AccountantDashboard>(`/dashboard/accountant${q}`);
  },
};
