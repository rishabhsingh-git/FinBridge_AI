import { AppDataSource, AuditAction, DocumentEvent, User, UserRole } from '@fin-bridge/db';
import { In } from 'typeorm';
import { audit } from '../../core/audit';

export const DOCUMENT_EVENT_LABELS: Record<string, string> = {
  UPLOAD_COMPLETED: 'Upload completed',
  AI_EXTRACTION_STARTED: 'AI extraction started',
  OCR_COMPLETED: 'OCR completed',
  VALIDATION_COMPLETED: 'Validation completed',
  AI_CATEGORIZATION_COMPLETED: 'AI categorization completed',
  ACCOUNTANT_OPENED: 'Accountant opened review',
  FIELDS_EDITED: 'Fields edited',
  CLASSIFICATION_CHANGED: 'Classification changed',
  CLARIFICATION_REQUESTED: 'Clarification requested',
  CLARIFICATION_REPLIED: 'Company replied',
  CLARIFICATION_RESOLVED: 'Clarification resolved',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  NEEDS_INFO: 'Information requested',
  RE_EXTRACT_STARTED: 'Re-extraction started',
  RE_EXTRACT_COMPLETED: 'Re-extraction completed',
  INCLUDED_IN_MIS: 'Included in MIS report',
};

export function actorKindFromRole(role?: string | null): string {
  if (!role) return 'SYSTEM';
  if (role === UserRole.ACCOUNTANT) return 'ACCOUNTANT';
  if (role === UserRole.FIRM_ADMIN) return 'FIRM_ADMIN';
  if (role === UserRole.COMPANY_ADMIN || role === UserRole.COMPANY_USER) return 'COMPANY';
  return 'SYSTEM';
}

export async function recordDocumentEvent(opts: {
  tenantId: string;
  documentId: string;
  eventType: string;
  actorKind?: string;
  actorId?: string | null;
  summary?: string;
  metadata?: Record<string, unknown>;
  durationMs?: number;
}): Promise<DocumentEvent> {
  const repo = AppDataSource.getRepository(DocumentEvent);
  const row = await repo.save(
    repo.create({
      tenantId: opts.tenantId,
      documentId: opts.documentId,
      eventType: opts.eventType,
      actorKind: opts.actorKind ?? 'SYSTEM',
      actorId: opts.actorId ?? null,
      summary: opts.summary ?? DOCUMENT_EVENT_LABELS[opts.eventType] ?? opts.eventType,
      metadata: opts.metadata ?? null,
      durationMs: opts.durationMs ?? null,
    }),
  );

  if (opts.actorId) {
    await audit({
      tenantId: opts.tenantId,
      actorId: opts.actorId,
      action: AuditAction.UPDATE,
      entity: 'Document',
      entityId: opts.documentId,
      metadata: { eventType: opts.eventType, ...opts.metadata },
    });
  }

  return row;
}

export async function listDocumentTimeline(documentId: string) {
  const repo = AppDataSource.getRepository(DocumentEvent);
  const events = await repo.find({
    where: { documentId },
    order: { createdAt: 'ASC' },
  });
  const actorIds = Array.from(
    new Set(events.map((e) => e.actorId).filter(Boolean) as string[]),
  );
  const users =
    actorIds.length > 0
      ? await AppDataSource.getRepository(User).find({ where: { id: In(actorIds) } })
      : [];
  const userMap = new Map(users.map((u) => [u.id, u]));

  return events.map((e) => {
    const actor = e.actorId ? userMap.get(e.actorId) : undefined;
    let actorKind = e.actorKind as 'AI' | 'COMPANY' | 'ACCOUNTANT' | 'FIRM_ADMIN' | 'SYSTEM';
    if (e.actorKind === 'AI') actorKind = 'AI';
    return {
      id: e.id,
      eventType: e.eventType,
      label: DOCUMENT_EVENT_LABELS[e.eventType] ?? e.eventType,
      summary: e.summary,
      actorKind,
      actorName: actor?.name ?? (e.actorKind === 'AI' ? 'FinBridge AI' : null),
      durationMs: e.durationMs,
      metadata: e.metadata,
      createdAt: e.createdAt.toISOString(),
    };
  });
}
