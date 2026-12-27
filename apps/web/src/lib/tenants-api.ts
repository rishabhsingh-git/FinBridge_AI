'use client';

import type {
  CreateTenantRequest,
  CreateTenantResponse,
  ExtractAgreementPlanResponse,
  TenantDto,
  TenantPlan,
  TenantStatus,
} from '@fin-bridge/types';
import { apiClient, apiGet, apiPatch, apiPost } from './api-client';

export interface FirmSettingsUpdate {
  name?: string;
  legalName?: string | null;
  primaryContactEmail?: string | null;
  branding?: Record<string, unknown>;
}

export const tenantsApi = {
  list: () => apiGet<TenantDto[]>('/tenants'),
  get: (id: string) => apiGet<TenantDto>(`/tenants/${id}`),
  me: () => apiGet<TenantDto>('/tenants/me'),
  updateMe: (body: FirmSettingsUpdate) =>
    apiPatch<TenantDto, FirmSettingsUpdate>('/tenants/me', body),
  create: (body: CreateTenantRequest) =>
    apiPost<CreateTenantResponse, CreateTenantRequest>('/tenants', body),
  update: (
    id: string,
    body: Partial<{
      name: string;
      legalName: string;
      primaryContactEmail: string;
      plan: TenantPlan;
      status: TenantStatus;
    }>,
  ) => apiPatch<TenantDto, typeof body>(`/tenants/${id}`, body),

  extractPlan: async (
    agreementId: string,
    file: File | null,
  ): Promise<ExtractAgreementPlanResponse> => {
    const form = new FormData();
    form.append('agreementId', agreementId);
    if (file) form.append('file', file);
    const res = await apiClient.post<{ ok: true; data: ExtractAgreementPlanResponse }>(
      '/tenants/extract-plan',
      form,
      { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 },
    );
    return res.data.data;
  },
};
