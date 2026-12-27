export type DocumentType =
  | 'INVOICE'
  | 'BANK_STATEMENT'
  | 'SALARY_REGISTER'
  | 'RECEIPT'
  | 'MIS_REPORT'
  | 'OTHER';

export type DocumentStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'EXTRACTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'FAILED';

export interface DocumentDto {
  id: string;
  tenantId: string;
  companyId: string;
  companyName?: string;
  uploaderId: string;
  uploaderName?: string;
  type: DocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  status: DocumentStatus;
  confidenceScore: number;
  previewUrl?: string;
  downloadUrl?: string;
  extractedData?: Record<string, unknown> | null;
  aiMeta?: Record<string, unknown> | null;
  anomalies?: Array<{ type: string; severity: string; message: string }>;
  reviewerId?: string | null;
  reviewerName?: string | null;
  reviewerNotes?: string | null;
  reviewedAt?: string | null;
  transactionStatus?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDocumentRequest {
  companyId: string;
  type: DocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
}

export interface PresignUploadRequest {
  companyId: string;
  fileName: string;
  mimeType: string;
  type: DocumentType;
}

export interface PresignUploadResponse {
  uploadUrl: string;
  storageKey: string;
  publicUrl: string;
  expiresInSeconds: number;
  fields?: Record<string, string>;
}
