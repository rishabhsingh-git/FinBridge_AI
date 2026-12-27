export interface ExtractionLineItem {
  description: string;
  quantity?: number | null;
  unitPrice?: number | null;
  amount: number;
  hsn?: string | null;
  taxRate?: number | null;
  confidence: number;
}

export interface ExtractedInvoice {
  vendor: string | null;
  vendorGstin: string | null;
  vendorAddress: string | null;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  dueDate: string | null;
  buyer: string | null;
  buyerGstin: string | null;
  currency: string;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
  lineItems: ExtractionLineItem[];
}

export interface ExtractionAnomaly {
  type:
    | 'AMOUNT_MISMATCH'
    | 'MISSING_FIELD'
    | 'LOW_CONFIDENCE'
    | 'DUPLICATE_SUSPECT'
    | 'GSTIN_INVALID'
    | 'AMOUNT_DEVIATION'
    | 'TAX_MISMATCH'
    | 'CURRENCY_UNCERTAIN';
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  message: string;
  field?: string;
}

export interface AICategorySuggestion {
  paymentHeadCode: string;
  paymentHeadName: string;
  subHeadCode?: string;
  subHeadName?: string;
  reason: string;
  confidence: number;
}

import type { DetectedDocumentKind } from './document-intelligence';

export interface ExtractionResult {
  documentId: string;
  invoice: ExtractedInvoice;
  documentKind?: DetectedDocumentKind;
  documentKindConfidence?: number;
  fieldConfidence: Record<string, number>;
  overallConfidence: number;
  anomalies: ExtractionAnomaly[];
  categorySuggestions: AICategorySuggestion[];
  reasoning: string;
  model: string;
  latencyMs: number;
  tokensUsed?: number;
}

export interface ExtractionRequest {
  documentId: string;
  tenantId: string;
  companyId: string;
  storageKey: string;
  mimeType: string;
  fileName: string;
  paymentHeads?: Array<{
    code: string;
    name: string;
    keywords?: string[];
    vendorPatterns?: string[];
    subHeads?: Array<{
      code: string;
      name: string;
      keywords?: string[];
      vendorPatterns?: string[];
    }>;
  }>;
}

export interface CopilotMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CopilotRequest {
  documentId: string;
  transactionId?: string;
  history: CopilotMessage[];
  question: string;
  context?: {
    extractedData?: Record<string, unknown>;
    paymentHeads?: Array<{ code: string; name: string }>;
  };
}

export interface SuggestedAction {
  label: string;
  action: string;
  payload?: unknown;
}

export interface CopilotResponse {
  reply: string;
  suggestedActions?: SuggestedAction[];
}
