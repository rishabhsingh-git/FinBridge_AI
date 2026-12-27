export interface PlatformActivityItem {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  actorName: string | null;
  tenantId: string | null;
  createdAt: string;
  summary: string;
}

export interface PlatformDashboard {
  totalTenants: number;
  activeTenants: number;
  trialTenants: number;
  totalCompanies: number;
  totalUsers: number;
  documentsProcessedThisMonth: number;
  invoicesProcessed: number;
  aiExtractionCount: number;
  txnsApprovedThisMonth: number;
  activityFeed: PlatformActivityItem[];
  recentTenants: Array<{
    id: string;
    name: string;
    slug: string;
    plan: string;
    status: string;
    createdAt: string;
  }>;
  tenantActivity: Array<{ date: string; documents: number }>;
}

export interface FirmAiMetrics {
  aiAccuracyPercent: number;
  lowConfidenceDocs: number;
  autoApproveCandidates: number;
  topAnomalyVendor: string | null;
}

export interface FirmCompanyHealthRow {
  companyId: string;
  companyName: string;
  status: string;
  pendingDocs: number;
  highRisk: number;
  lastUploadAt: string | null;
  primaryAccountant: string | null;
  health: 'HEALTHY' | 'ATTENTION' | 'AT_RISK';
}

export interface FirmEscalationItem {
  documentId: string;
  documentName: string;
  companyId: string;
  companyName: string;
  reason: string;
  confidenceScore: number;
  createdAt: string;
}

export interface FirmTeamPerformanceRow {
  accountantId: string;
  name: string;
  assignedCompanies: number;
  pending: number;
  avgReviewHours: number | null;
}

export interface FirmDashboard {
  totalCompanies: number;
  totalAccountants: number;
  documentsThisMonth: number;
  pendingReview: number;
  approvedThisMonth: number;
  rejectedThisMonth: number;
  recentDocuments: Array<{
    id: string;
    companyName: string;
    type: string;
    originalName: string;
    status: string;
    confidenceScore: number;
    createdAt: string;
  }>;
  accountantWorkload: Array<{ accountantId: string; name: string; assignedCount: number; pending: number }>;
  aiMetrics: FirmAiMetrics;
  companyHealth: FirmCompanyHealthRow[];
  escalations: FirmEscalationItem[];
  teamPerformance: FirmTeamPerformanceRow[];
}

export interface CompanyAiInsight {
  id: string;
  kind: 'SPEND' | 'RISK' | 'ACCURACY' | 'ACTION' | 'VENDOR';
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success';
}

export interface CompanyDashboard {
  pendingDocuments: number;
  approvedDocuments: number;
  underReview: number;
  needsInfoCount: number;
  monthlySpend: number;
  monthlySpendByHead: Array<{ head: string; amount: number }>;
  spendTrend: Array<{ month: string; amount: number }>;
  invoicesProcessedThisMonth: number;
  aiAccuracyPercent: number;
  lowConfidenceCount: number;
  openClarifications: number;
  aiInsights: CompanyAiInsight[];
  recentDocuments: Array<{
    id: string;
    type: string;
    originalName: string;
    status: string;
    confidenceScore: number;
    createdAt: string;
  }>;
}

export interface AccountantDashboard {
  assignedCompanies: number;
  pendingReview: number;
  reviewedToday: number;
  reviewedThisWeek: number;
  highAnomalyCount: number;
  averageConfidence: number;
  approvedToday: number;
  rejectedToday: number;
  companies: Array<{
    id: string;
    name: string;
    pendingReview: number;
    highAnomalyCount: number;
    avgConfidence: number;
    lastUploadAt: string | null;
  }>;
  queue: Array<{
    id: string;
    documentId: string;
    companyId: string;
    companyName: string;
    vendor?: string | null;
    totalAmount: string;
    aiConfidence: number;
    status: string;
    createdAt: string;
    anomalyCount: number;
  }>;
  recentApprovals: Array<{
    id: string;
    documentId: string;
    companyName: string;
    vendor?: string | null;
    totalAmount: string;
    reviewedAt: string | null;
  }>;
}
