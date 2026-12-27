export type MISReportStatus =
  | 'DRAFT'
  | 'AWAITING_PUBLICATION'
  | 'PUBLISHED'
  | 'ARCHIVED';

export interface MISCategoryBreakdownDto {
  category: string;
  amount: number;
  percentage: number;
  transactionCount: number;
}

export interface MISTopVendorDto {
  vendor: string;
  amount: number;
  transactionCount: number;
}

export interface MISReportSummary {
  totalExpenses?: number;
  totalTax?: number;
  transactionCount?: number;
  averageInvoice?: number;
  uniqueVendors?: number;
  totalRevenue?: number;
  netProfit?: number;
  categories?: MISCategoryBreakdownDto[];
  topVendors?: MISTopVendorDto[];
  momChangePercent?: number | null;
  [key: string]: unknown;
}

export interface MISReportHighlights {
  bullets?: string[];
  narrative?: string;
  aiModel?: string;
  aiLatencyMs?: number;
}

export interface MISReportDto {
  id: string;
  tenantId: string;
  companyId: string;
  companyName?: string;
  accountantId: string;
  accountantName?: string;
  title: string;
  period: string;
  storageKey?: string | null;
  downloadUrl?: string | null;
  status: MISReportStatus;
  summary?: MISReportSummary | null;
  highlights?: MISReportHighlights | null;
  publishedAt?: string | null;
  publishedById?: string | null;
  createdAt: string;
}

export interface CreateMISReportRequest {
  companyId: string;
  title: string;
  period: string;
  storageKey?: string;
  summary?: Record<string, number>;
  highlights?: { bullets?: string[] };
}

export interface AIDraftMISRequest {
  companyId: string;
  period: string;
}
