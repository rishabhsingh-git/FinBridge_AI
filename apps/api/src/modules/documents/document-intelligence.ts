import type { DocumentIntelligence, DetectedDocumentKind } from '@fin-bridge/types';
import type { DocumentType } from '@fin-bridge/db';

const KIND_LABELS: Record<DetectedDocumentKind, string> = {
  TAX_INVOICE: 'Tax invoice',
  PAYSLIP: 'Payslip',
  BANK_STATEMENT: 'Bank statement',
  RECEIPT: 'Receipt',
  UTILITY_BILL: 'Utility bill',
  CONTRACT: 'Contract',
  LEDGER: 'Ledger',
  UNKNOWN: 'Financial document',
};

const INVOICE_ONLY_FIELDS = new Set(['vendorGstin', 'invoiceNumber']);
const INVOICE_ONLY_TYPES = new Set(['GSTIN_INVALID']);

export function classifyDocumentKind(opts: {
  fileName: string;
  reasoning?: string | null;
  uploadedType?: DocumentType | string | null;
  aiKind?: string | null;
  aiKindConfidence?: number | null;
}): { kind: DetectedDocumentKind; confidence: number } {
  if (opts.aiKind && opts.aiKindConfidence) {
    return {
      kind: opts.aiKind as DetectedDocumentKind,
      confidence: opts.aiKindConfidence,
    };
  }

  const text = `${opts.fileName} ${opts.reasoning ?? ''}`.toLowerCase();
  const rules: Array<[DetectedDocumentKind, RegExp]> = [
    ['PAYSLIP', /payslip|pay\s*slip|salary|payroll/],
    ['BANK_STATEMENT', /bank\s*statement|account\s*statement/],
    ['RECEIPT', /receipt|pos/],
    ['UTILITY_BILL', /utility|electricity|water\s*bill|internet/],
    ['CONTRACT', /contract|agreement/],
    ['LEDGER', /ledger|journal|trial\s*balance/],
    ['TAX_INVOICE', /tax\s*invoice|invoice|gst/],
  ];

  for (const [kind, re] of rules) {
    if (re.test(text)) {
      const fromName = re.test(opts.fileName.toLowerCase());
      return { kind, confidence: fromName ? 0.94 : 0.86 };
    }
  }

  const typeMap: Record<string, DetectedDocumentKind> = {
    INVOICE: 'TAX_INVOICE',
    BANK_STATEMENT: 'BANK_STATEMENT',
    SALARY_REGISTER: 'PAYSLIP',
    RECEIPT: 'RECEIPT',
    MIS_REPORT: 'LEDGER',
    OTHER: 'UNKNOWN',
  };
  if (opts.uploadedType && typeMap[String(opts.uploadedType)]) {
    return { kind: typeMap[String(opts.uploadedType)]!, confidence: 0.72 };
  }

  return { kind: 'TAX_INVOICE', confidence: 0.65 };
}

export function filterAnomaliesForKind(
  anomalies: Array<{ type: string; field?: string | null; message: string; severity?: string }>,
  kind: DetectedDocumentKind,
): typeof anomalies {
  if (kind === 'TAX_INVOICE') return anomalies;
  return anomalies.filter((a) => {
    if (INVOICE_ONLY_TYPES.has(a.type)) return false;
    if (a.field && INVOICE_ONLY_FIELDS.has(a.field)) return false;
    return true;
  });
}

function skippedValidations(kind: DetectedDocumentKind): string[] {
  if (kind === 'PAYSLIP') {
    return ['GSTIN format check', 'Invoice number requirement', 'GST tax reconciliation'];
  }
  if (kind === 'BANK_STATEMENT') {
    return ['GSTIN', 'Invoice number', 'Vendor GST validation'];
  }
  if (kind === 'CONTRACT') {
    return ['GSTIN', 'Tax amount validation', 'Payment head auto-posting'];
  }
  return [];
}

function requiredFields(kind: DetectedDocumentKind): string[] {
  switch (kind) {
    case 'PAYSLIP':
      return ['Employer name', 'Salary period', 'Net pay', 'Employee reference'];
    case 'BANK_STATEMENT':
      return ['Bank name', 'Account number', 'Statement period', 'Closing balance'];
    case 'TAX_INVOICE':
      return ['Vendor', 'GSTIN', 'Invoice number', 'Invoice date', 'Tax & total'];
    case 'RECEIPT':
      return ['Merchant', 'Date', 'Amount', 'Payment method'];
    case 'UTILITY_BILL':
      return ['Utility provider', 'Billing period', 'Amount due'];
    default:
      return ['Key identifiers', 'Amounts', 'Dates'];
  }
}

function workflowRoute(kind: DetectedDocumentKind): string {
  const routes: Record<DetectedDocumentKind, string> = {
    TAX_INVOICE: 'Transaction review → GST reconciliation',
    PAYSLIP: 'Payroll workflow → salary register',
    BANK_STATEMENT: 'Bank reconciliation workflow',
    RECEIPT: 'Expense receipt review',
    UTILITY_BILL: 'Operating expense review',
    CONTRACT: 'Agreement archive (no GST posting)',
    LEDGER: 'Ledger import review',
    UNKNOWN: 'Manual review queue',
  };
  return routes[kind];
}

function validationProfile(kind: DetectedDocumentKind): string {
  const profiles: Record<DetectedDocumentKind, string> = {
    TAX_INVOICE: 'Tax invoice (GST)',
    PAYSLIP: 'Payroll document',
    BANK_STATEMENT: 'Bank reconciliation',
    RECEIPT: 'Expense receipt',
    UTILITY_BILL: 'Utility bill',
    CONTRACT: 'Contract / agreement',
    LEDGER: 'Accounting ledger',
    UNKNOWN: 'General financial document',
  };
  return profiles[kind];
}

function buildSummaries(
  kind: DetectedDocumentKind,
  reasoning: string | null | undefined,
  filteredAnomalies: Array<{ type: string; message: string }>,
): { company: string; accountant: string } {
  const label = KIND_LABELS[kind];
  const issueCount = filteredAnomalies.length;

  if (kind === 'PAYSLIP') {
    return {
      company:
        'AI detected this file as a payslip or salary document, not a standard tax invoice. GST and invoice-number checks were skipped on purpose. Your accountant may ask for a GST-compliant vendor invoice if this was uploaded by mistake.',
      accountant:
        'Document classified as payroll/payslip — not a tax invoice. GSTIN and invoice-number validations were intentionally skipped. Route to payroll workflow or request a compliant tax invoice from the company.',
    };
  }

  if (kind === 'TAX_INVOICE' && issueCount > 0) {
    return {
      company:
        'AI finished reading this invoice. Some details may need your accountant’s review before approval. If anything looks wrong, you can upload a clearer copy or wait for a clarification request.',
      accountant: `Tax invoice profile applied. ${issueCount} validation item${issueCount === 1 ? '' : 's'} require review before approval.${reasoning ? ` ${reasoning}` : ''}`,
    };
  }

  return {
    company: `AI classified this as a ${label.toLowerCase()}. Review is in progress — you’ll be notified if your accountant needs anything else.`,
    accountant: `${label} detected.${reasoning ? ` ${reasoning}` : ''} Validation profile: ${validationProfile(kind)}.`,
  };
}

function suggestedActions(
  kind: DetectedDocumentKind,
  anomalies: Array<{ type: string; message: string }>,
): { company: string[]; accountant: string[] } {
  const company: string[] = [];
  const accountant: string[] = [];

  if (kind === 'PAYSLIP') {
    company.push('Upload a GST tax invoice if this was meant for vendor payment');
    company.push('Confirm salary period with your accountant');
    accountant.push('Reclassify as payroll / salary register');
    accountant.push('Exclude from GST reconciliation');
    accountant.push('Request compliant tax invoice from company');
    return { company, accountant };
  }

  if (anomalies.some((a) => a.type === 'GSTIN_INVALID')) {
    company.push('Ask your vendor for a GST-compliant invoice with a valid GSTIN');
    accountant.push('Request revised tax invoice with valid GSTIN');
  }
  if (anomalies.some((a) => a.type === 'MISSING_FIELD')) {
    company.push('Upload a clearer scan showing all header fields');
    accountant.push('Request clarification or re-upload');
  }
  if (kind === 'TAX_INVOICE') {
    accountant.push('Verify line items against payment head chart');
    accountant.push('Approve for MIS after validation');
  }

  if (!company.length) {
    company.push('Wait for accountant review');
    company.push('Reply if a clarification request arrives');
  }
  if (!accountant.length) {
    accountant.push('Approve if all fields match the source document');
    accountant.push('Escalate to firm admin if confidence remains low');
  }

  return { company, accountant };
}

export function buildDocumentIntelligence(opts: {
  fileName: string;
  uploadedType?: DocumentType | string | null;
  reasoning?: string | null;
  anomalies?: Array<{ type: string; field?: string | null; message: string; severity?: string }>;
  aiKind?: string | null;
  aiKindConfidence?: number | null;
}): DocumentIntelligence {
  const { kind, confidence } = classifyDocumentKind(opts);
  const filtered = filterAnomaliesForKind(opts.anomalies ?? [], kind);
  const summaries = buildSummaries(kind, opts.reasoning, filtered);
  const actions = suggestedActions(kind, filtered);

  return {
    detectedKind: kind,
    kindConfidence: confidence,
    validationProfile: validationProfile(kind),
    workflowRoute: workflowRoute(kind),
    summaryCompany: summaries.company,
    summaryAccountant: summaries.accountant,
    skippedValidations: skippedValidations(kind),
    requiredFields: requiredFields(kind),
    suggestedActionsCompany: actions.company,
    suggestedActionsAccountant: actions.accountant,
  };
}
