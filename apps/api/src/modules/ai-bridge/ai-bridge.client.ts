import axios, { AxiosInstance } from 'axios';
import type {
  AgreementExtractionResult,
  CopilotRequest,
  CopilotResponse,
  ExtractionRequest,
  ExtractionResult,
} from '@fin-bridge/types';
import { env } from '../../config/env';
import { logger } from '../../config/logger';

export interface AgreementExtractionRequest {
  agreementId: string;
  storageKey: string;
  mimeType: string;
  fileName: string;
}

export interface MISDraftTransactionInput {
  vendor?: string | null;
  paymentHead?: string | null;
  subHead?: string | null;
  totalAmount: number;
  taxAmount: number;
  invoiceDate?: string | null;
  currency?: string;
}

export interface MISDraftRequest {
  companyId: string;
  companyName: string;
  period: string;
  transactions: MISDraftTransactionInput[];
  previousPeriodSummary?: Record<string, unknown> | null;
}

export interface MISCategoryBreakdown {
  category: string;
  amount: number;
  percentage: number;
  transactionCount: number;
}

export interface MISTopVendor {
  vendor: string;
  amount: number;
  transactionCount: number;
}

export interface MISSummary {
  totalExpenses: number;
  totalTax: number;
  transactionCount: number;
  averageInvoice: number;
  uniqueVendors: number;
  categories: MISCategoryBreakdown[];
  topVendors: MISTopVendor[];
  momChangePercent?: number | null;
}

export interface MISDraftResult {
  title: string;
  period: string;
  summary: MISSummary;
  highlights: string[];
  narrative: string;
  model: string;
  latencyMs: number;
}

const http: AxiosInstance = axios.create({
  baseURL: env.AI_BASE_URL,
  timeout: 60000,
  headers: { 'x-internal-token': env.AI_INTERNAL_TOKEN },
});

http.interceptors.response.use(
  (r) => r,
  (err) => {
    logger.error({ err: err?.message, data: err?.response?.data }, 'AI service call failed');
    return Promise.reject(err);
  },
);

export const aiBridge = {
  async extract(req: ExtractionRequest): Promise<ExtractionResult> {
    const { data } = await http.post<ExtractionResult>('/v1/extract', req);
    return data;
  },

  async copilot(req: CopilotRequest): Promise<CopilotResponse> {
    const { data } = await http.post<CopilotResponse>('/v1/copilot', req);
    return data;
  },

  async agreementExtract(req: AgreementExtractionRequest): Promise<AgreementExtractionResult> {
    const { data } = await http.post<AgreementExtractionResult>('/v1/agreements/extract', req);
    return data;
  },

  async misDraft(req: MISDraftRequest): Promise<MISDraftResult> {
    const { data } = await http.post<MISDraftResult>('/v1/mis/draft', req);
    return data;
  },

  async health(): Promise<{ ok: boolean; model?: string }> {
    try {
      const { data } = await http.get<{ ok: boolean; model?: string }>('/health');
      return data;
    } catch {
      return { ok: false };
    }
  },
};
