import type { TransactionDto, TransactionStatus } from './transaction';

const CONFIDENCE_ESCALATION_THRESHOLD = 0.7;

export type SupervisionDoc = { anomalies?: Array<unknown> | null } | null | undefined;

export function hasRiskSignals(
  txn: Pick<TransactionDto, 'aiConfidence' | 'anomalies'>,
  doc?: SupervisionDoc,
): boolean {
  if ((txn.aiConfidence ?? 1) < CONFIDENCE_ESCALATION_THRESHOLD) return true;
  if ((txn.anomalies?.length ?? 0) > 0) return true;
  if ((doc?.anomalies?.length ?? 0) > 0) return true;
  return false;
}

export function isEscalatedForSupervision(
  txn: Pick<TransactionDto, 'aiConfidence' | 'anomalies' | 'escalatedAt' | 'status'>,
  doc?: SupervisionDoc,
  opts?: { companyUnassigned?: boolean },
): boolean {
  if (txn.escalatedAt) return true;
  if (opts?.companyUnassigned) return true;
  if (hasRiskSignals(txn, doc)) return true;
  if (txn.status === 'NEEDS_INFO') return true;
  return false;
}

export function accountantHasReviewed(
  txn: Pick<TransactionDto, 'accountantTouchedAt' | 'status'> & {
    reviewerRole?: string | null;
  },
): boolean {
  if (txn.accountantTouchedAt) return true;
  if (txn.reviewerRole === 'ACCOUNTANT') return true;
  return false;
}

const FINAL_STATUSES: TransactionStatus[] = ['APPROVED', 'REJECTED'];

export function canFirmAdminReview(
  txn: TransactionDto & { reviewerRole?: string | null },
  doc?: SupervisionDoc,
  opts?: { companyUnassigned?: boolean },
): { allowed: boolean; reason: string; escalated: boolean } {
  const escalated = isEscalatedForSupervision(txn, doc, opts);
  const accountantDone = accountantHasReviewed(txn);

  if (
    FINAL_STATUSES.includes(txn.status) &&
    accountantDone &&
    escalated
  ) {
    return {
      allowed: true,
      reason: 'Supervisory override on a finalized transaction.',
      escalated: true,
    };
  }

  if (FINAL_STATUSES.includes(txn.status)) {
    return {
      allowed: false,
      reason: 'Transaction is finalized. No supervisory action required.',
      escalated,
    };
  }

  if (escalated || accountantDone) {
    return {
      allowed: true,
      reason: escalated
        ? 'Escalated for supervisory review — override and finalize when ready.'
        : 'Accountant completed first review — supervisory override available.',
      escalated,
    };
  }

  return {
    allowed: false,
    reason:
      'Awaiting assigned accountant first review. Firm Admin can approve or reject once the invoice is escalated or after accountant review.',
    escalated: false,
  };
}

export function isSupervisoryQueueItem(
  txn: Pick<TransactionDto, 'aiConfidence' | 'anomalies' | 'escalatedAt' | 'status'>,
  opts?: { companyUnassigned?: boolean },
): boolean {
  if (isEscalatedForSupervision(txn, undefined, opts)) return true;
  if (txn.status === 'NEEDS_INFO') return true;
  if (
    (txn.status === 'PENDING' || txn.status === 'UNDER_REVIEW') &&
    opts?.companyUnassigned
  ) {
    return true;
  }
  return false;
}
