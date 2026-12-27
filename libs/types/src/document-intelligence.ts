export type DetectedDocumentKind =
  | 'TAX_INVOICE'
  | 'PAYSLIP'
  | 'BANK_STATEMENT'
  | 'RECEIPT'
  | 'UTILITY_BILL'
  | 'CONTRACT'
  | 'LEDGER'
  | 'UNKNOWN';

export interface DocumentIntelligence {
  detectedKind: DetectedDocumentKind;
  kindConfidence: number;
  validationProfile: string;
  workflowRoute: string;
  summaryCompany: string;
  summaryAccountant: string;
  skippedValidations: string[];
  requiredFields: string[];
  suggestedActionsCompany: string[];
  suggestedActionsAccountant: string[];
}
