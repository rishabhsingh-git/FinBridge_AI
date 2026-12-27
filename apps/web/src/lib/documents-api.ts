'use client';

import type {
  CreateClarificationRequest,
  DocumentClarificationDto,
  DocumentDto,
  DocumentStatus,
  DocumentTimelineEvent,
  DocumentType,
  ReplyClarificationRequest,
} from '@fin-bridge/types';
import { apiClient, apiGet, apiPost } from './api-client';

export interface UploadDocumentParams {
  file: File;
  companyId: string;
  type: DocumentType;
  onUploadProgress?: (pct: number) => void;
}

export const documentsApi = {
  async upload({
    file,
    companyId,
    type,
    onUploadProgress,
  }: UploadDocumentParams): Promise<DocumentDto> {
    const form = new FormData();
    form.append('file', file);
    form.append('companyId', companyId);
    form.append('type', type);

    const res = await apiClient.post<{ ok: true; data: DocumentDto }>(
      '/documents/upload',
      form,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (e) => {
          if (!onUploadProgress) return;
          const total = e.total ?? file.size;
          if (total > 0) {
            onUploadProgress(Math.round((e.loaded / total) * 100));
          }
        },
      },
    );
    return res.data.data;
  },

  get: (id: string) => apiGet<DocumentDto>(`/documents/${id}`),

  list: (params: { companyId?: string; status?: DocumentStatus; type?: DocumentType; limit?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.companyId) q.set('companyId', params.companyId);
    if (params.status) q.set('status', params.status);
    if (params.type) q.set('type', params.type);
    if (params.limit) q.set('limit', String(params.limit));
    const qs = q.toString();
    return apiGet<DocumentDto[]>(`/documents${qs ? `?${qs}` : ''}`);
  },

  triggerExtract: (id: string, reason?: string) =>
    apiPost<DocumentDto, { reason?: string }>(`/documents/${id}/extract`, { reason }),

  recordReviewOpened: (id: string) =>
    apiPost<{ recorded: boolean }>(`/documents/${id}/review-opened`, {}),

  listTimeline: (documentId: string) =>
    apiGet<DocumentTimelineEvent[]>(`/documents/${documentId}/timeline`),

  listClarifications: (documentId: string) =>
    apiGet<DocumentClarificationDto[]>(`/documents/${documentId}/clarifications`),

  createClarification: (documentId: string, body: CreateClarificationRequest) =>
    apiPost<DocumentClarificationDto, CreateClarificationRequest>(
      `/documents/${documentId}/clarifications`,
      body,
    ),

  replyClarification: (
    documentId: string,
    clarificationId: string,
    body: ReplyClarificationRequest,
  ) =>
    apiPost<DocumentClarificationDto, ReplyClarificationRequest>(
      `/documents/${documentId}/clarifications/${clarificationId}/reply`,
      body,
    ),

  resolveClarification: (documentId: string, clarificationId: string) =>
    apiPost<DocumentClarificationDto>(`/documents/${documentId}/clarifications/${clarificationId}/resolve`, {}),

  listComments: (documentId: string) =>
    apiGet<DocumentCommentDto[]>(`/documents/${documentId}/comments`),

  addComment: (documentId: string, body: string) =>
    apiPost<DocumentCommentDto, { body: string }>(`/documents/${documentId}/comments`, { body }),
};

export interface DocumentCommentDto {
  id: string;
  documentId: string;
  authorId: string;
  authorName: string;
  authorRole?: string | null;
  body: string;
  createdAt: string;
}
