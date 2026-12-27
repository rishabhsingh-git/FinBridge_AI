import type { PlanCode } from './billing';

export type AgreementStatus =
  | 'DRAFT'
  | 'AWAITING_EXTRACTION'
  | 'EXTRACTING'
  | 'VERIFIED'
  | 'PROVISIONED'
  | 'FAILED';

export interface AgreementDto {
  id: string;
  slug: string;
  firmName: string;
  businessAddress: string | null;
  gstNumber: string | null;
  plan: PlanCode;
  primaryAdminName: string;
  primaryAdminEmail: string;
  signedBy: string | null;
  signedAt: string | null;
  startDate: string;
  endDate: string;
  agreementPdfKey: string | null;
  agreementPdfUrl?: string | null;
  signedPdfKey: string | null;
  signedPdfUrl?: string | null;
  status: AgreementStatus;
  aiExtraction: AgreementExtractionResult | null;
  extractionConfidence: number;
  failureReason: string | null;
  createdById: string | null;
  provisionedTenantId: string | null;
  provisionedAdminUserId: string | null;
  provisionedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAgreementRequest {
  slug: string;
  firmName: string;
  businessAddress?: string;
  gstNumber?: string;
  plan: PlanCode;
  primaryAdminName: string;
  primaryAdminEmail: string;
  signedBy: string;
  declarationAccepted: boolean;
}

export interface AgreementExtractionField {
  value: string | null;
  confidence: number;
}

export interface AgreementExtractionResult {
  firmName: AgreementExtractionField;
  businessAddress: AgreementExtractionField;
  gstNumber: AgreementExtractionField;
  selectedPlan: {
    value: PlanCode | null;
    confidence: number;
  };
  primaryAdminName: AgreementExtractionField;
  primaryAdminEmail: AgreementExtractionField;
  signaturePresent: boolean;
  signatureConfidence: number;
  overallConfidence: number;
  reasoning: string;
  model: string;
  latencyMs: number;
}

export interface AgreementProvisionResult {
  agreement: AgreementDto;
  tenantId: string;
  adminUserId: string;
  adminEmail: string;
  temporaryPassword: string;
  setupLink: string;
}

export interface AgreementListQuery {
  status?: AgreementStatus;
  limit?: number;
}
