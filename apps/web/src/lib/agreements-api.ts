'use client';

import type {
  AgreementDto,
  AgreementStatus,
  CreateAgreementRequest,
} from '@fin-bridge/types';
import { apiGet, apiPost } from './api-client';

export const agreementsApi = {
  list: (opts: { status?: AgreementStatus; open?: boolean } = {}) => {
    const params = new URLSearchParams();
    if (opts.status) params.set('status', opts.status);
    if (opts.open) params.set('open', '1');
    const qs = params.toString();
    return apiGet<AgreementDto[]>(`/agreements${qs ? `?${qs}` : ''}`);
  },

  get: (id: string) => apiGet<AgreementDto>(`/agreements/${id}`),

  create: (body: CreateAgreementRequest) =>
    apiPost<AgreementDto, CreateAgreementRequest>('/agreements', body),

  /**
   * Authenticated direct download — the API streams the PDF bytes through;
   * the client never sees an S3/MinIO URL.
   */
  download: async (id: string): Promise<void> => {
    const { apiClient } = await import('./api-client');
    const res = await apiClient.get<Blob>(`/agreements/${id}/download`, {
      responseType: 'blob',
    });
    const blob = res.data;
    const filenameHeader = res.headers['content-disposition'] as string | undefined;
    const match = filenameHeader?.match(/filename="([^"]+)"/);
    const filename = match?.[1] ?? `agreement-${id}.pdf`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
};
