'use client';

import type {
  AIDraftMISRequest,
  CreateMISReportRequest,
  MISReportDto,
} from '@fin-bridge/types';
import { apiDelete, apiGet, apiPost } from './api-client';

export const reportsApi = {
  list: (companyId?: string) => {
    const qs = companyId ? `?companyId=${companyId}` : '';
    return apiGet<MISReportDto[]>(`/reports${qs}`);
  },
  create: (body: CreateMISReportRequest) =>
    apiPost<MISReportDto, CreateMISReportRequest>('/reports', body),
  aiDraft: (body: AIDraftMISRequest) =>
    apiPost<MISReportDto, AIDraftMISRequest>('/reports/ai-draft', body),
  submitForPublication: (id: string) =>
    apiPost<MISReportDto>(`/reports/${id}/submit-for-publication`),
  publish: (id: string) =>
    apiPost<MISReportDto>(`/reports/${id}/publish`),
  delete: (id: string) =>
    apiDelete<{ deleted: true }>(`/reports/${id}`),
};
