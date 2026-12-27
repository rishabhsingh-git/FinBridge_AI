export type CompanyStatus = 'ACTIVE' | 'ONBOARDING' | 'ARCHIVED';

export interface CompanyDto {
  id: string;
  tenantId: string;
  name: string;
  legalName?: string | null;
  gstin?: string | null;
  pan?: string | null;
  industry?: string | null;
  address?: string | null;
  defaultCurrency: string;
  status: CompanyStatus;
  createdAt: string;
  metrics?: {
    documentsTotal: number;
    documentsPending: number;
    txnsAwaitingReview: number;
    monthlySpend: number;
  };
  assignedAccountants?: Array<{ id: string; name: string; isPrimary: boolean }>;
}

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

export interface CompanyWorkloadSummary {
  id: string;
  name: string;
  status: CompanyStatus;
  pendingReview: number;
  highAnomalyCount: number;
  avgConfidence: number;
  lastUploadAt: string | null;
}

export interface AssignAccountantRequest {
  accountantId: string;
  isPrimary?: boolean;
}
