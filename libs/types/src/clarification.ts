export type ClarificationRequestType =
  | 'MISSING_GSTIN'
  | 'UNCLEAR_SCAN'
  | 'DUPLICATE_CONFIRM'
  | 'MISSING_ATTACHMENT'
  | 'VENDOR_MISMATCH'
  | 'AMOUNT_MISMATCH'
  | 'MISSING_SIGNATURE'
  | 'OTHER';

export type ClarificationStatus = 'OPEN' | 'REPLIED' | 'RESOLVED';

export type ClarificationPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface DocumentClarificationDto {
  id: string;
  documentId: string;
  transactionId?: string | null;
  requestType: ClarificationRequestType;
  priority: ClarificationPriority;
  status: ClarificationStatus;
  message: string;
  reply?: string | null;
  requestedById: string;
  requestedByName: string;
  requestedByRole?: string | null;
  repliedById?: string | null;
  repliedByName?: string | null;
  resolvedById?: string | null;
  resolvedByName?: string | null;
  createdAt: string;
  repliedAt?: string | null;
  resolvedAt?: string | null;
}

export interface CreateClarificationRequest {
  requestType: ClarificationRequestType;
  priority?: ClarificationPriority;
  message: string;
  transactionId?: string;
}

export interface ReplyClarificationRequest {
  reply: string;
}
