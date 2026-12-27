'use client';

import type {
  ReviewActionRequest,
  TransactionDto,
  TransactionStatus,
  UpdateTransactionRequest,
} from '@fin-bridge/types';
import { apiGet, apiPatch, apiPost } from './api-client';

export const transactionsApi = {
  list: (params: { documentId?: string; companyId?: string; status?: TransactionStatus; limit?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.documentId) q.set('documentId', params.documentId);
    if (params.companyId) q.set('companyId', params.companyId);
    if (params.status) q.set('status', params.status);
    if (params.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return apiGet<TransactionDto[]>(`/transactions${qs ? `?${qs}` : ''}`);
  },

  get: (id: string) => apiGet<TransactionDto>(`/transactions/${id}`),

  update: (id: string, body: UpdateTransactionRequest) =>
    apiPatch<TransactionDto, UpdateTransactionRequest>(`/transactions/${id}`, body),

  review: (id: string, body: ReviewActionRequest) =>
    apiPost<TransactionDto, ReviewActionRequest>(`/transactions/${id}/review`, body),

  escalate: (id: string) => apiPost<TransactionDto>(`/transactions/${id}/escalate`, {}),

  submitForReview: (id: string) => apiPost<TransactionDto>(`/transactions/${id}/submit-for-review`, {}),
};
