import {
  AppDataSource,
  Assignment,
  Document,
  Transaction,
  User,
} from '@fin-bridge/db';
import { canFirmAdminReview, isEscalatedForSupervision } from '@fin-bridge/types';
import type { TransactionDto } from '@fin-bridge/types';
import { ForbiddenError } from '../../core/errors';

export function shouldAutoEscalate(
  aiConfidence: number,
  anomalies: Array<unknown>,
): boolean {
  return isEscalatedForSupervision(
    {
      aiConfidence,
      anomalies: anomalies as TransactionDto['anomalies'],
      escalatedAt: null,
      status: 'PENDING',
    },
    { anomalies },
  );
}

export async function isCompanyUnassigned(companyId: string): Promise<boolean> {
  const count = await AppDataSource.getRepository(Assignment).count({
    where: { companyId },
  });
  return count === 0;
}

export async function assertFirmAdminCanReview(
  txn: Transaction,
  doc: Document | null,
): Promise<void> {
  const reviewer = txn.reviewerId
    ? await AppDataSource.getRepository(User).findOne({ where: { id: txn.reviewerId } })
    : null;
  const companyUnassigned = await isCompanyUnassigned(txn.companyId);

  const dto: TransactionDto & { reviewerRole?: string | null } = {
    id: txn.id,
    tenantId: txn.tenantId,
    companyId: txn.companyId,
    documentId: txn.documentId,
    taxableAmount: String(txn.taxableAmount),
    taxAmount: String(txn.taxAmount),
    totalAmount: String(txn.totalAmount),
    currency: txn.currency,
    status: txn.status,
    aiConfidence: txn.aiConfidence,
    lineItems: [],
    anomalies: (txn.anomalies ?? []) as TransactionDto['anomalies'],
    escalatedAt: txn.escalatedAt?.toISOString() ?? null,
    accountantTouchedAt: txn.accountantTouchedAt?.toISOString() ?? null,
    reviewerRole: reviewer?.role ?? null,
    createdAt: txn.createdAt.toISOString(),
    updatedAt: txn.updatedAt.toISOString(),
  };

  const { allowed, reason } = canFirmAdminReview(dto, doc, { companyUnassigned });
  if (!allowed) {
    throw new ForbiddenError(reason);
  }
}

export function markAccountantTouched(txn: Transaction): void {
  txn.accountantTouchedAt = new Date();
}
