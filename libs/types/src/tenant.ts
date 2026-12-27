export type TenantStatus = 'ACTIVE' | 'TRIAL' | 'SUSPENDED' | 'CHURNED';
export type TenantPlan = 'STARTER' | 'GROWTH' | 'ENTERPRISE';

export interface TenantDto {
  id: string;
  slug: string;
  name: string;
  legalName?: string | null;
  primaryContactEmail?: string | null;
  plan: TenantPlan;
  status: TenantStatus;
  branding: Record<string, unknown>;
  createdAt: string;
  metrics?: {
    companyCount: number;
    userCount: number;
    accountantCount: number;
    documentsThisMonth: number;
    invoicesProcessed: number;
    aiExtractions: number;
    storageBytes: number;
    txnsApprovedThisMonth: number;
    subscriptionStatus?: string | null;
    invoiceLimit?: number;
    storageLimitGb?: number;
    aiUsage?: {
      total: number;
      thisMonth: number;
      limit: number; // -1 = unlimited
      byEntity: Array<{ entity: string; count: number }>;
      recent: Array<{
        id: string;
        entity: string;
        entityId: string | null;
        actorName?: string | null;
        createdAt: string;
        metadata?: Record<string, unknown>;
      }>;
    };
  };
}

export interface CreateTenantResponse {
  tenant: TenantDto;
  adminUserId: string;
  setupLink: string;
  inviteEmail: string;
  temporaryPassword: string;
  /** Plan code extracted by AI from the uploaded signed agreement. */
  extractedPlan?: TenantPlan;
  /** Confidence score [0,1] of the AI extraction. */
  extractionConfidence?: number;
  /** Razorpay subscription details when not in demo mode. */
  razorpay?: {
    keyId: string;
    subscriptionId: string;
  } | null;
  subscriptionId?: string;
}

export interface CreateTenantRequest {
  slug: string;
  name: string;
  legalName?: string;
  primaryContactEmail?: string;
  status?: TenantStatus;
  adminEmail: string;
  adminName: string;
  adminPassword?: string;
  /** Required: the agreement this firm is being provisioned against. */
  agreementId: string;
}

export interface ExtractAgreementPlanRequest {
  agreementId: string;
}

export interface ExtractAgreementPlanResponse {
  plan: TenantPlan;
  confidence: number;
  signaturePresent: boolean;
  reasoning: string;
}

export interface PaymentHeadDto {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  description?: string | null;
  parentId?: string | null;
  isActive: boolean;
  children?: PaymentHeadDto[];
}
