export type TransactionStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'NEEDS_INFO';

export interface LineItem {
  description: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  hsn?: string;
  taxRate?: number;
}

export interface TransactionDto {
  id: string;
  tenantId: string;
  companyId: string;
  documentId: string;
  vendor?: string | null;
  vendorGstin?: string | null;
  invoiceNumber?: string | null;
  invoiceDate?: string | null;
  dueDate?: string | null;
  taxableAmount: string;
  taxAmount: string;
  totalAmount: string;
  currency: string;
  paymentHeadId?: string | null;
  paymentHeadName?: string | null;
  subHeadId?: string | null;
  subHeadName?: string | null;
  status: TransactionStatus;
  aiConfidence: number;
  aiSuggestions?: Record<string, unknown> | null;
  lineItems: LineItem[];
  anomalies?: Array<{ type: string; severity: string; message: string }>;
  notes?: string | null;
  reviewerId?: string | null;
  reviewerName?: string | null;
  reviewerRole?: string | null;
  reviewedAt?: string | null;
  escalatedAt?: string | null;
  accountantTouchedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateTransactionRequest {
  vendor?: string;
  vendorGstin?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  dueDate?: string;
  taxableAmount?: string;
  taxAmount?: string;
  totalAmount?: string;
  currency?: string;
  paymentHeadId?: string | null;
  subHeadId?: string | null;
  lineItems?: LineItem[];
  notes?: string;
}

export interface ReviewActionRequest {
  action: 'APPROVE' | 'REJECT' | 'REQUEST_INFO';
  notes?: string;
}
