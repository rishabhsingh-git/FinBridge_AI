import { AppDataSource, PaymentHead } from '@fin-bridge/db';
import { applyInternalClassification } from './payment-head-ai';

/** When an accountant corrects category, remember vendor on that head for future AI. */
export async function learnVendorFromCorrection(
  headId: string | null | undefined,
  subHeadId: string | null | undefined,
  vendor: string | null | undefined,
): Promise<void> {
  const v = vendor?.trim();
  if (!v || v.length < 2) return;

  const targetId = subHeadId ?? headId;
  if (!targetId) return;

  const repo = AppDataSource.getRepository(PaymentHead);
  const head = await repo.findOne({ where: { id: targetId } });
  if (!head) return;

  const existing = head.vendorPatterns ?? [];
  const norm = v.toLowerCase();
  if (existing.some((p) => p.toLowerCase() === norm)) return;

  head.vendorPatterns = [...existing, v].slice(0, 24);
  applyInternalClassification(head, head.vendorPatterns);
  await repo.save(head);
}
