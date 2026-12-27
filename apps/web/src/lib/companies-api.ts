'use client';

import type { CompanyDto } from '@fin-bridge/types';
import { apiDelete, apiGet, apiPatch, apiPost } from './api-client';

export interface CreateCompanyAdminRequest {
  name: string;
  email: string;
  password: string;
}

export interface CreateCompanyRequest {
  name: string;
  legalName?: string;
  gstin?: string;
  pan?: string;
  industry?: string;
  address?: string;
  defaultCurrency?: string;
  admin: CreateCompanyAdminRequest;
}

export interface UpdateCompanyRequest {
  name?: string;
  legalName?: string | null;
  gstin?: string | null;
  pan?: string | null;
  industry?: string | null;
  address?: string | null;
  defaultCurrency?: string;
  status?: 'ACTIVE' | 'ONBOARDING' | 'ARCHIVED';
}

export const companiesApi = {
  list: () => apiGet<CompanyDto[]>('/companies'),
  get: (id: string) => apiGet<CompanyDto>(`/companies/${id}`),
  create: (body: CreateCompanyRequest) =>
    apiPost<CompanyDto, CreateCompanyRequest>('/companies', body),
  update: (id: string, body: UpdateCompanyRequest) =>
    apiPatch<CompanyDto, UpdateCompanyRequest>(`/companies/${id}`, body),
  assignAccountant: (companyId: string, accountantId: string) =>
    apiPost<{ id: string; status?: string }, { accountantId: string; isPrimary?: boolean }>(
      `/companies/${companyId}/assign`,
      { accountantId },
    ),
  unassignAccountant: (companyId: string, accountantId: string) =>
    apiDelete<{ unassigned: true }>(`/companies/${companyId}/assign/${accountantId}`),
  delete: (id: string) => apiDelete<{ deleted: true }>(`/companies/${id}`),
};
