'use client';

import { apiDelete, apiGet, apiPatch, apiPost } from './api-client';

export interface PaymentHeadNode {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  parentId?: string | null;
  businessType?: string | null;
  commonVendors?: string[];
  smartCategorization?: boolean;
  applicableIndustries?: string[];
  children?: PaymentHeadNode[];
}

export interface CreatePaymentHeadRequest {
  name: string;
  code: string;
  description?: string;
  parentId?: string | null;
  businessType?: string | null;
  commonVendors?: string[];
  smartCategorization?: boolean;
  applicableIndustries?: string[];
}

export interface ClassificationPreview {
  likelyVendors: string[];
  classificationHints: string[];
}

export const paymentHeadsApi = {
  list: () => apiGet<PaymentHeadNode[]>('/payment-heads'),
  classificationPreview: (body: {
    name: string;
    code: string;
    description?: string;
    businessType?: string | null;
    commonVendors?: string[];
  }) =>
    apiPost<ClassificationPreview, typeof body>('/payment-heads/classification-preview', body),
  create: (body: CreatePaymentHeadRequest) =>
    apiPost<PaymentHeadNode, CreatePaymentHeadRequest>('/payment-heads', body),
  update: (id: string, body: Partial<CreatePaymentHeadRequest>) =>
    apiPatch<PaymentHeadNode, Partial<CreatePaymentHeadRequest>>(`/payment-heads/${id}`, body),
  delete: (id: string) => apiDelete<{ deleted: true }>(`/payment-heads/${id}`),
};
