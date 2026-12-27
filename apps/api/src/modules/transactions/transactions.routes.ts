import { Router } from 'express';
import { z } from 'zod';
import {
  AppDataSource,
  AuditAction,
  Document,
  DocumentComment,
  DocumentStatus,
  PaymentHead,
  Transaction,
  TransactionStatus,
  User,
  UserRole,
} from '@fin-bridge/db';
import { FindOptionsWhere, In } from 'typeorm';
import {
  companyWhereClause,
  resolveCompanyIdsForList,
} from '../../core/company-access';
import type { TransactionDto } from '@fin-bridge/types';
import { asyncHandler, ok, routeParam } from '../../core/http';
import { appNotify } from '../../core/notify';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { ForbiddenError, NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';
import { documentsService } from '../documents/documents.service';
import { learnVendorFromCorrection } from '../payment-heads/payment-head-learning';
import {
  actorKindFromRole,
  recordDocumentEvent,
} from '../documents/document-events.service';
import {
  assertFirmAdminCanReview,
  markAccountantTouched,
} from './transactions-supervision';

const router: Router = Router();

function toDto(t: Transaction, opts: { head?: PaymentHead; sub?: PaymentHead; reviewer?: User } = {}): TransactionDto {
  return {
    id: t.id,
    tenantId: t.tenantId,
    companyId: t.companyId,
    documentId: t.documentId,
    vendor: t.vendor ?? null,
    vendorGstin: t.vendorGstin ?? null,
    invoiceNumber: t.invoiceNumber ?? null,
    invoiceDate: t.invoiceDate ? new Date(t.invoiceDate).toISOString().slice(0, 10) : null,
    dueDate: t.dueDate ? new Date(t.dueDate).toISOString().slice(0, 10) : null,
    taxableAmount: String(t.taxableAmount ?? 0),
    taxAmount: String(t.taxAmount ?? 0),
    totalAmount: String(t.totalAmount ?? 0),
    currency: t.currency,
    paymentHeadId: t.paymentHeadId ?? null,
    paymentHeadName: opts.head?.name ?? null,
    subHeadId: t.subHeadId ?? null,
    subHeadName: opts.sub?.name ?? null,
    status: t.status,
    aiConfidence: t.aiConfidence,
    aiSuggestions: t.aiSuggestions ?? null,
    lineItems: (t.lineItems ?? []) as unknown as TransactionDto['lineItems'],
    anomalies: (t.anomalies ?? []) as unknown as TransactionDto['anomalies'],
    notes: t.notes ?? null,
    reviewerId: t.reviewerId ?? null,
    reviewerName: opts.reviewer?.name ?? null,
    reviewerRole: opts.reviewer?.role ?? null,
    reviewedAt: t.reviewedAt?.toISOString() ?? null,
    escalatedAt: t.escalatedAt?.toISOString() ?? null,
    accountantTouchedAt: t.accountantTouchedAt?.toISOString() ?? null,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const repo = AppDataSource.getRepository(Transaction);
    const where: FindOptionsWhere<Transaction> = {};
    if (user.role === UserRole.FIRM_ADMIN) {
      where.tenantId = user.tenantId!;
      if (req.query.companyId) where.companyId = req.query.companyId as string;
    } else if (user.role === UserRole.ACCOUNTANT) {
      where.tenantId = user.tenantId!;
      const companyIds = await resolveCompanyIdsForList(
        user,
        req.query.companyId as string | undefined,
      );
      Object.assign(where, companyWhereClause(companyIds));
    } else if (user.companyId) {
      where.companyId = user.companyId;
    }
    if (req.query.status) where.status = req.query.status as TransactionStatus;
    if (req.query.documentId) where.documentId = req.query.documentId as string;

    const txns = await repo.find({
      where,
      order: { createdAt: 'DESC' },
      take: Math.min(Number(req.query.limit ?? 50), 200),
    });

    const headIds = Array.from(new Set(txns.flatMap((t) => [t.paymentHeadId, t.subHeadId]).filter(Boolean) as string[]));
    const heads = headIds.length
      ? await AppDataSource.getRepository(PaymentHead).find({ where: { id: In(headIds) } })
      : [];
    const headMap = new Map(heads.map((h) => [h.id, h]));

    const reviewerIds = Array.from(
      new Set(txns.map((t) => t.reviewerId).filter(Boolean) as string[]),
    );
    const reviewers = reviewerIds.length
      ? await AppDataSource.getRepository(User).find({ where: { id: In(reviewerIds) } })
      : [];
    const reviewerMap = new Map(reviewers.map((r) => [r.id, r]));

    ok(
      res,
      txns.map((t) =>
        toDto(t, {
          head: t.paymentHeadId ? headMap.get(t.paymentHeadId) : undefined,
          sub: t.subHeadId ? headMap.get(t.subHeadId) : undefined,
          reviewer: t.reviewerId ? reviewerMap.get(t.reviewerId) : undefined,
        }),
      ),
    );
  }),
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Transaction);
    const txn = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!txn) throw new NotFoundError('Transaction not found');
    await documentsService.assertCompanyAccess(txn.companyId, req.user!);

    const heads = await AppDataSource.getRepository(PaymentHead).find({
      where: { id: In([txn.paymentHeadId, txn.subHeadId].filter(Boolean) as string[]) },
    });
    const headMap = new Map(heads.map((h) => [h.id, h]));
    const reviewer = txn.reviewerId
      ? await AppDataSource.getRepository(User).findOne({ where: { id: txn.reviewerId } })
      : undefined;

    ok(
      res,
      toDto(txn, {
        head: txn.paymentHeadId ? headMap.get(txn.paymentHeadId) : undefined,
        sub: txn.subHeadId ? headMap.get(txn.subHeadId) : undefined,
        reviewer: reviewer ?? undefined,
      }),
    );
  }),
);

const updateSchema = z.object({
  vendor: z.string().optional(),
  vendorGstin: z.string().optional(),
  invoiceNumber: z.string().optional(),
  invoiceDate: z.string().optional(),
  dueDate: z.string().optional(),
  taxableAmount: z.string().optional(),
  taxAmount: z.string().optional(),
  totalAmount: z.string().optional(),
  currency: z.string().optional(),
  paymentHeadId: z.string().uuid().nullable().optional(),
  subHeadId: z.string().uuid().nullable().optional(),
  lineItems: z
    .array(
      z.object({
        description: z.string(),
        quantity: z.number().optional(),
        unitPrice: z.number().optional(),
        amount: z.number(),
        hsn: z.string().optional(),
        taxRate: z.number().optional(),
      }),
    )
    .optional(),
  notes: z.string().optional(),
});

router.patch(
  '/:id',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const repo = AppDataSource.getRepository(Transaction);
    const txn = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!txn) throw new NotFoundError();
    await documentsService.assertCompanyAccess(txn.companyId, req.user!);

    const docRepo = AppDataSource.getRepository(Document);
    const docForGate = await docRepo.findOne({ where: { id: txn.documentId } });
    if (req.user!.role === UserRole.FIRM_ADMIN) {
      await assertFirmAdminCanReview(txn, docForGate);
    }

    if (body.vendor !== undefined) txn.vendor = body.vendor;
    if (body.vendorGstin !== undefined) txn.vendorGstin = body.vendorGstin;
    if (body.invoiceNumber !== undefined) txn.invoiceNumber = body.invoiceNumber;
    if (body.invoiceDate !== undefined) txn.invoiceDate = new Date(body.invoiceDate);
    if (body.dueDate !== undefined) txn.dueDate = new Date(body.dueDate);
    if (body.taxableAmount !== undefined) txn.taxableAmount = body.taxableAmount;
    if (body.taxAmount !== undefined) txn.taxAmount = body.taxAmount;
    if (body.totalAmount !== undefined) txn.totalAmount = body.totalAmount;
    if (body.currency !== undefined) txn.currency = body.currency;
    const categoryChanged =
      (body.paymentHeadId !== undefined && body.paymentHeadId !== txn.paymentHeadId) ||
      (body.subHeadId !== undefined && body.subHeadId !== txn.subHeadId);

    if (body.paymentHeadId !== undefined) txn.paymentHeadId = body.paymentHeadId;
    if (body.subHeadId !== undefined) txn.subHeadId = body.subHeadId;
    if (body.lineItems !== undefined)
      txn.lineItems = body.lineItems as unknown as Array<Record<string, unknown>>;
    if (body.notes !== undefined) txn.notes = body.notes;

    if (txn.status === TransactionStatus.PENDING) txn.status = TransactionStatus.UNDER_REVIEW;
    if (req.user!.role === UserRole.ACCOUNTANT) markAccountantTouched(txn);
    await repo.save(txn);

    if (categoryChanged) {
      await learnVendorFromCorrection(
        txn.paymentHeadId,
        txn.subHeadId,
        txn.vendor ?? null,
      );
    }

    const fields = Object.keys(body);
    if (fields.length > 0) {
      await recordDocumentEvent({
        tenantId: txn.tenantId,
        documentId: txn.documentId,
        eventType: categoryChanged ? 'CLASSIFICATION_CHANGED' : 'FIELDS_EDITED',
        actorKind: actorKindFromRole(req.user!.role),
        actorId: req.user!.sub,
        metadata: { fields, categoryChanged },
      });
    }

    await audit({
      tenantId: txn.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.UPDATE,
      entity: 'Transaction',
      entityId: txn.id,
      metadata: { fields: Object.keys(body) },
    });

    const heads = await AppDataSource.getRepository(PaymentHead).find({
      where: { id: In([txn.paymentHeadId, txn.subHeadId].filter(Boolean) as string[]) },
    });
    const headMap = new Map(heads.map((h) => [h.id, h]));
    ok(
      res,
      toDto(txn, {
        head: txn.paymentHeadId ? headMap.get(txn.paymentHeadId) : undefined,
        sub: txn.subHeadId ? headMap.get(txn.subHeadId) : undefined,
      }),
    );
  }),
);

router.post(
  '/:id/submit-for-review',
  requireAuth,
  requireRoles(UserRole.COMPANY_ADMIN, UserRole.COMPANY_USER),
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Transaction);
    const txn = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!txn) throw new NotFoundError();
    if (txn.companyId !== req.user!.companyId) throw new ForbiddenError();
    if (txn.status !== TransactionStatus.PENDING) {
      throw new ForbiddenError('Only PENDING transactions can be submitted for review');
    }
    txn.status = TransactionStatus.UNDER_REVIEW;
    await repo.save(txn);
    await audit({
      tenantId: txn.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.UPDATE,
      entity: 'Transaction',
      entityId: txn.id,
      metadata: { submittedForReview: true },
    });
    const heads = await AppDataSource.getRepository(PaymentHead).find({
      where: { id: In([txn.paymentHeadId, txn.subHeadId].filter(Boolean) as string[]) },
    });
    const headMap = new Map(heads.map((h) => [h.id, h]));
    ok(
      res,
      toDto(txn, {
        head: txn.paymentHeadId ? headMap.get(txn.paymentHeadId) : undefined,
        sub: txn.subHeadId ? headMap.get(txn.subHeadId) : undefined,
      }),
    );
  }),
);

const reviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'REQUEST_INFO']),
  notes: z.string().optional(),
});

router.post(
  '/:id/review',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = reviewSchema.parse(req.body);
    const repo = AppDataSource.getRepository(Transaction);
    const txn = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!txn) throw new NotFoundError();
    await documentsService.assertCompanyAccess(txn.companyId, req.user!);

    const docRepo = AppDataSource.getRepository(Document);
    const doc = await docRepo.findOne({ where: { id: txn.documentId } });
    if (req.user!.role === UserRole.FIRM_ADMIN) {
      await assertFirmAdminCanReview(txn, doc);
    } else {
      markAccountantTouched(txn);
    }

    if (body.action === 'APPROVE') {
      if (!txn.paymentHeadId) {
        throw new ForbiddenError('Cannot approve transaction without assigning a payment head category');
      }
      txn.status = TransactionStatus.APPROVED;
    }
    if (body.action === 'REJECT') txn.status = TransactionStatus.REJECTED;
    if (body.action === 'REQUEST_INFO') txn.status = TransactionStatus.NEEDS_INFO;

    const reviewEventType =
      body.action === 'APPROVE'
        ? 'APPROVED'
        : body.action === 'REJECT'
          ? 'REJECTED'
          : 'NEEDS_INFO';

    txn.reviewerId = req.user!.sub;
    txn.reviewedAt = new Date();
    if (body.notes) txn.notes = body.notes;
    await repo.save(txn);

    if (doc) {
      if (body.action === 'APPROVE') doc.status = DocumentStatus.APPROVED;
      else if (body.action === 'REJECT') doc.status = DocumentStatus.REJECTED;
      else doc.status = DocumentStatus.UNDER_REVIEW;
      doc.reviewerId = req.user!.sub;
      doc.reviewedAt = new Date();
      if (body.notes) doc.reviewerNotes = body.notes;
      await docRepo.save(doc);
      await recordDocumentEvent({
        tenantId: txn.tenantId,
        documentId: txn.documentId,
        eventType: reviewEventType,
        actorKind: actorKindFromRole(req.user!.role),
        actorId: req.user!.sub,
        metadata: { notes: body.notes },
      });
    }

    if (body.action === 'REQUEST_INFO' && body.notes?.trim() && doc) {
      await AppDataSource.getRepository(DocumentComment).save(
        AppDataSource.getRepository(DocumentComment).create({
          tenantId: doc.tenantId,
          documentId: doc.id,
          authorId: req.user!.sub,
          body: body.notes.trim(),
        }),
      );
      appNotify({
        tenantId: doc.tenantId,
        companyId: doc.companyId,
        type: 'INFO',
        title: 'Action required',
        message: body.notes.trim(),
        href: `/workspace/documents`,
      });
    }

    await audit({
      tenantId: txn.tenantId,
      actorId: req.user!.sub,
      action:
        body.action === 'APPROVE'
          ? AuditAction.APPROVE
          : body.action === 'REJECT'
            ? AuditAction.REJECT
            : AuditAction.UPDATE,
      entity: 'Transaction',
      entityId: txn.id,
      metadata: { notes: body.notes },
    });

    const actionLabel =
      body.action === 'APPROVE' ? 'approved' : body.action === 'REJECT' ? 'rejected' : 'flagged';
    appNotify({
      tenantId: txn.tenantId,
      companyId: txn.companyId,
      type: body.action === 'APPROVE' ? 'APPROVE' : body.action === 'REJECT' ? 'REJECT' : 'INFO',
      title: `Transaction ${actionLabel}`,
      message: `${txn.vendor ?? 'Invoice'} · ₹${Number(txn.totalAmount).toLocaleString('en-IN')}`,
      href: doc ? `/review/${doc.id}` : `/workspace/transactions`,
    });

    const reviewer = await AppDataSource.getRepository(User).findOne({
      where: { id: req.user!.sub },
    });
    const heads = await AppDataSource.getRepository(PaymentHead).find({
      where: { id: In([txn.paymentHeadId, txn.subHeadId].filter(Boolean) as string[]) },
    });
    const headMap = new Map(heads.map((h) => [h.id, h]));
    ok(
      res,
      toDto(txn, {
        head: txn.paymentHeadId ? headMap.get(txn.paymentHeadId) : undefined,
        sub: txn.subHeadId ? headMap.get(txn.subHeadId) : undefined,
        reviewer: reviewer ?? undefined,
      }),
    );
  }),
);

router.post(
  '/:id/escalate',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT),
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Transaction);
    const txn = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!txn) throw new NotFoundError();
    await documentsService.assertCompanyAccess(txn.companyId, req.user!);
    txn.escalatedAt = new Date();
    markAccountantTouched(txn);
    await repo.save(txn);
    await audit({
      tenantId: txn.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.UPDATE,
      entity: 'Transaction',
      entityId: txn.id,
      metadata: { escalated: true },
    });
    ok(res, toDto(txn));
  }),
);

export default router;
