import {
  AppDataSource,
  AuditAction,
  Document,
  DocumentStatus,
  DocumentType,
  PaymentHead,
  Transaction,
  TransactionStatus,
} from '@fin-bridge/db';
import type { DocumentDto } from '@fin-bridge/types';
import { logger } from '../../config/logger';
import { NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';
import { presignGetUrl } from '../../core/storage';
import { aiBridge } from '../ai-bridge/ai-bridge.client';
import { appNotify } from '../../core/notify';
import { assertCompanyAccess as assertCompanyAccessCore } from '../../core/company-access';
import { recordDocumentEvent } from './document-events.service';
import { buildFieldExplanations } from './field-explanations';
import { buildDocumentIntelligence, filterAnomaliesForKind } from './document-intelligence';

export async function toDocumentDto(
  doc: Document,
  opts: { withUrls?: boolean } = {},
): Promise<DocumentDto> {
  const dto: DocumentDto = {
    id: doc.id,
    tenantId: doc.tenantId,
    companyId: doc.companyId,
    uploaderId: doc.uploaderId,
    type: doc.type,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    sizeBytes: Number(doc.sizeBytes),
    storageKey: doc.storageKey,
    status: doc.status,
    confidenceScore: doc.confidenceScore,
    extractedData: doc.extractedData ?? null,
    aiMeta: doc.aiMeta ?? null,
    anomalies: (doc.anomalies ?? []) as Array<{
      type: string;
      severity: string;
      message: string;
    }>,
    reviewerId: doc.reviewerId ?? null,
    reviewerNotes: doc.reviewerNotes ?? null,
    reviewedAt: doc.reviewedAt?.toISOString() ?? null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
  if (opts.withUrls) {
    try {
      dto.previewUrl = await presignGetUrl(doc.storageKey, 900);
      dto.downloadUrl = dto.previewUrl;
    } catch (err) {
      logger.warn({ err, key: doc.storageKey }, 'failed to presign preview url');
    }
  }

  const prevMeta = (doc.aiMeta ?? {}) as Record<string, unknown>;
  const reasoning = (prevMeta.reasoning as string) ?? null;
  const rawAnomalies = (doc.anomalies ?? []) as Array<{
    type: string;
    field?: string | null;
    message: string;
    severity?: string;
  }>;
  const intelligence =
    (prevMeta.documentIntelligence as ReturnType<typeof buildDocumentIntelligence>) ??
    buildDocumentIntelligence({
      fileName: doc.originalName,
      uploadedType: doc.type,
      reasoning,
      anomalies: rawAnomalies,
      aiKind: (prevMeta.documentKind as string) ?? null,
      aiKindConfidence: (prevMeta.documentKindConfidence as number) ?? null,
    });
  const filtered = filterAnomaliesForKind(rawAnomalies, intelligence.detectedKind);
  dto.anomalies = filtered.map((a) => ({
    type: a.type,
    severity: a.severity ?? 'LOW',
    message: a.message,
  }));
  dto.aiMeta = { ...prevMeta, documentIntelligence: intelligence };

  return dto;
}

export const documentsService = {
  async triggerExtraction(
    documentId: string,
    opts: { actorId?: string; reason?: string; isRetry?: boolean } = {},
  ): Promise<void> {
    const docRepo = AppDataSource.getRepository(Document);
    const txnRepo = AppDataSource.getRepository(Transaction);
    const headRepo = AppDataSource.getRepository(PaymentHead);
    const started = Date.now();

    const doc = await docRepo.findOne({ where: { id: documentId } });
    if (!doc) throw new NotFoundError('Document not found');

    if (opts.isRetry && doc.extractedData) {
      const history = (doc.aiMeta as { extractionHistory?: unknown[] } | null)
        ?.extractionHistory ?? [];
      history.push({
        at: new Date().toISOString(),
        confidence: doc.confidenceScore,
        extractedData: doc.extractedData,
        reason: opts.reason ?? 'Re-run requested',
      });
      doc.aiMeta = { ...(doc.aiMeta ?? {}), extractionHistory: history.slice(-5) };
      await recordDocumentEvent({
        tenantId: doc.tenantId,
        documentId: doc.id,
        eventType: 'RE_EXTRACT_STARTED',
        actorKind: opts.actorId ? 'ACCOUNTANT' : 'SYSTEM',
        actorId: opts.actorId ?? null,
        metadata: { reason: opts.reason },
      });
    }

    doc.status = DocumentStatus.PROCESSING;
    await docRepo.save(doc);

    await recordDocumentEvent({
      tenantId: doc.tenantId,
      documentId: doc.id,
      eventType: opts.isRetry ? 'RE_EXTRACT_STARTED' : 'AI_EXTRACTION_STARTED',
      actorKind: 'AI',
      metadata: { reason: opts.reason },
    });

    appNotify({
      tenantId: doc.tenantId,
      companyId: doc.companyId,
      type: 'EXTRACT',
      title: 'AI extraction started',
      message: `${doc.originalName} is being processed.`,
      href: `/review/${doc.id}`,
    });

    const heads = await headRepo.find({ where: { tenantId: doc.tenantId } });
    const mapHeadHint = (h: PaymentHead) => ({
      code: h.code,
      name: h.name,
      keywords: h.aiKeywords ?? [],
      vendorPatterns: h.vendorPatterns ?? [],
    });
    const paymentHeadHints = heads
      .filter((h) => !h.parentId)
      .map((parent) => ({
        ...mapHeadHint(parent),
        subHeads: heads
          .filter((h) => h.parentId === parent.id)
          .map((s) => mapHeadHint(s)),
      }));

    try {
      const result = await aiBridge.extract({
        documentId: doc.id,
        tenantId: doc.tenantId,
        companyId: doc.companyId,
        storageKey: doc.storageKey,
        mimeType: doc.mimeType,
        fileName: doc.originalName,
        paymentHeads: paymentHeadHints,
      });

      const latencyMs = result.latencyMs ?? Date.now() - started;
      doc.status = DocumentStatus.EXTRACTED;
      doc.confidenceScore = result.overallConfidence;
      doc.extractedData = result.invoice as unknown as Record<string, unknown>;
      const prevMeta = (doc.aiMeta ?? {}) as Record<string, unknown>;
      const rawAnomalies = (result.anomalies ?? []) as Array<{
        type: string;
        field?: string | null;
        message: string;
        severity?: string;
      }>;
      const intelligence = buildDocumentIntelligence({
        fileName: doc.originalName,
        uploadedType: doc.type,
        reasoning: result.reasoning,
        anomalies: rawAnomalies,
        aiKind: result.documentKind ?? null,
        aiKindConfidence: result.documentKindConfidence ?? null,
      });
      const filteredAnomalies = filterAnomaliesForKind(rawAnomalies, intelligence.detectedKind);
      doc.aiMeta = {
        ...prevMeta,
        model: result.model,
        latencyMs,
        tokensUsed: result.tokensUsed,
        reasoning: result.reasoning,
        documentKind: result.documentKind ?? intelligence.detectedKind,
        documentKindConfidence: result.documentKindConfidence ?? intelligence.kindConfidence,
        fieldConfidence: result.fieldConfidence,
        categorySuggestions: result.categorySuggestions,
        documentIntelligence: intelligence,
        fieldExplanations: buildFieldExplanations(
          result.fieldConfidence ?? {},
          rawAnomalies,
          result.invoice as { vendor?: string | null; currency?: string },
          intelligence.detectedKind,
        ),
      };
      doc.anomalies = filteredAnomalies as unknown as Array<Record<string, unknown>>;
      await docRepo.save(doc);

      const topSuggestion = result.categorySuggestions?.[0];
      const parentHeads = heads.filter((h) => !h.parentId);
      const matchedHead = topSuggestion
        ? parentHeads.find((h) => h.code === topSuggestion.paymentHeadCode) ??
          parentHeads.find(
            (h) =>
              h.name.toLowerCase() ===
              (topSuggestion.paymentHeadName ?? '').toLowerCase(),
          )
        : undefined;
      const childHeads = matchedHead
        ? heads.filter((h) => h.parentId === matchedHead.id)
        : [];
      const matchedSub = topSuggestion && matchedHead
        ? (topSuggestion.subHeadCode &&
            childHeads.find((h) => h.code === topSuggestion.subHeadCode)) ??
          (topSuggestion.subHeadName &&
            childHeads.find(
              (h) =>
                h.name.toLowerCase() === topSuggestion.subHeadName!.toLowerCase(),
            ))
        : undefined;

      const inv = result.invoice;
      const txnAnomalies = (result.anomalies ?? []) as unknown as Array<
        Record<string, unknown>
      >;
      const autoEscalate =
        result.overallConfidence < 0.7 || txnAnomalies.length > 0;
      await txnRepo.save(
        txnRepo.create({
          tenantId: doc.tenantId,
          companyId: doc.companyId,
          documentId: doc.id,
          vendor: inv.vendor ?? undefined,
          vendorGstin: inv.vendorGstin ?? undefined,
          invoiceNumber: inv.invoiceNumber ?? undefined,
          invoiceDate: inv.invoiceDate ? new Date(inv.invoiceDate) : undefined,
          dueDate: inv.dueDate ? new Date(inv.dueDate) : undefined,
          taxableAmount: String(inv.taxableAmount ?? 0),
          taxAmount: String(inv.taxAmount ?? 0),
          totalAmount: String(inv.totalAmount ?? 0),
          currency: inv.currency || 'UNKNOWN',
          status: TransactionStatus.PENDING,
          aiConfidence: result.overallConfidence,
          aiSuggestions: {
            categorySuggestions: result.categorySuggestions,
            reasoning: result.reasoning,
          },
          paymentHeadId: matchedHead ? matchedHead.id : null,
          subHeadId: matchedSub ? matchedSub.id : null,
          lineItems: (inv.lineItems ?? []) as unknown as Array<Record<string, unknown>>,
          anomalies: txnAnomalies,
          escalatedAt: autoEscalate ? new Date() : null,
        }),
      );

      await recordDocumentEvent({
        tenantId: doc.tenantId,
        documentId: doc.id,
        eventType: 'OCR_COMPLETED',
        actorKind: 'AI',
        durationMs: Math.round(latencyMs * 0.6),
      });
      await recordDocumentEvent({
        tenantId: doc.tenantId,
        documentId: doc.id,
        eventType: 'VALIDATION_COMPLETED',
        actorKind: 'AI',
        metadata: { anomalyCount: result.anomalies.length },
      });
      await recordDocumentEvent({
        tenantId: doc.tenantId,
        documentId: doc.id,
        eventType: 'AI_CATEGORIZATION_COMPLETED',
        actorKind: 'AI',
        durationMs: latencyMs,
        metadata: {
          paymentHead: topSuggestion?.paymentHeadName,
          subHead: topSuggestion?.subHeadName,
        },
      });
      if (opts.isRetry) {
        await recordDocumentEvent({
          tenantId: doc.tenantId,
          documentId: doc.id,
          eventType: 'RE_EXTRACT_COMPLETED',
          actorKind: 'AI',
          actorId: opts.actorId ?? null,
          durationMs: latencyMs,
        });
      }

      await audit({
        tenantId: doc.tenantId,
        action: AuditAction.EXTRACT,
        entity: 'Document',
        entityId: doc.id,
        metadata: {
          model: result.model,
          confidence: result.overallConfidence,
          anomalies: result.anomalies.length,
          retry: opts.isRetry ?? false,
        },
      });

      appNotify({
        tenantId: doc.tenantId,
        companyId: doc.companyId,
        type: 'REVIEW',
        title: 'Ready for accountant review',
        message: `${doc.originalName} extracted at ${Math.round(result.overallConfidence * 100)}% confidence.`,
        href: `/review/${doc.id}`,
      });
    } catch (err) {
      logger.error({ err, documentId }, 'extraction failed');
      doc.status = DocumentStatus.FAILED;
      doc.aiMeta = { error: (err as Error).message };
      await docRepo.save(doc);

      appNotify({
        tenantId: doc.tenantId,
        companyId: doc.companyId,
        type: 'INFO',
        title: 'Extraction failed',
        message: `${doc.originalName} could not be processed.`,
        href: `/workspace/documents`,
      });
    }
  },

  async scopeFilterForUser(user: {
    role: string;
    tenantId: string | null;
    companyId: string | null;
    sub: string;
  }): Promise<{ tenantId?: string; companyId?: string }> {
    if (user.role === 'PLATFORM_ADMIN') return {};
    if (user.role === 'FIRM_ADMIN' || user.role === 'ACCOUNTANT')
      return { tenantId: user.tenantId! };
    return { companyId: user.companyId! };
  },

  async assertCompanyAccess(
    companyId: string,
    user: {
      role: string;
      tenantId: string | null;
      companyId: string | null;
      sub: string;
    },
  ): Promise<void> {
    await assertCompanyAccessCore(companyId, user);
  },

  async getById(documentId: string): Promise<Document> {
    const doc = await AppDataSource.getRepository(Document).findOne({
      where: { id: documentId },
    });
    if (!doc) throw new NotFoundError('Document not found');
    return doc;
  },
};
