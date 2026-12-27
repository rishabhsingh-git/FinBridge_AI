import { Router } from 'express';
import { z } from 'zod';
import {
  AppDataSource,
  Document,
  DocumentClarification,
  Transaction,
  TransactionStatus,
  UserRole,
} from '@fin-bridge/db';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { ForbiddenError, NotFoundError } from '../../core/errors';
import { documentsService } from './documents.service';
import { actorKindFromRole, recordDocumentEvent } from './document-events.service';
import { appNotify } from '../../core/notify';

const router: Router = Router({ mergeParams: true });

const createSchema = z.object({
  requestType: z.enum([
    'MISSING_GSTIN',
    'UNCLEAR_SCAN',
    'DUPLICATE_CONFIRM',
    'MISSING_ATTACHMENT',
    'VENDOR_MISMATCH',
    'AMOUNT_MISMATCH',
    'MISSING_SIGNATURE',
    'OTHER',
  ]),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  message: z.string().min(3).max(4000),
  transactionId: z.string().uuid().optional(),
});

const replySchema = z.object({
  reply: z.string().min(1).max(4000),
});

function toDto(c: DocumentClarification) {
  return {
    id: c.id,
    documentId: c.documentId,
    transactionId: c.transactionId ?? null,
    requestType: c.requestType,
    priority: c.priority,
    status: c.status,
    message: c.message,
    reply: c.reply ?? null,
    requestedById: c.requestedById,
    requestedByName: c.requestedBy?.name ?? 'User',
    requestedByRole: c.requestedBy?.role ?? null,
    repliedById: c.repliedById ?? null,
    repliedByName: c.repliedBy?.name ?? null,
    resolvedById: c.resolvedById ?? null,
    resolvedByName: c.resolvedBy?.name ?? null,
    createdAt: c.createdAt.toISOString(),
    repliedAt: c.repliedAt?.toISOString() ?? null,
    resolvedAt: c.resolvedAt?.toISOString() ?? null,
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const doc = await documentsService.getById(documentId);
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);

    const rows = await AppDataSource.getRepository(DocumentClarification).find({
      where: { documentId },
      order: { createdAt: 'ASC' },
      relations: { requestedBy: true, repliedBy: true, resolvedBy: true },
    });
    ok(res, rows.map(toDto));
  }),
);

router.post(
  '/',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const body = createSchema.parse(req.body);
    const doc = await documentsService.getById(documentId);
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);
    const user = req.user!;

    const row = await AppDataSource.getRepository(DocumentClarification).save(
      AppDataSource.getRepository(DocumentClarification).create({
        tenantId: doc.tenantId,
        documentId,
        transactionId: body.transactionId ?? null,
        requestedById: user.sub,
        requestType: body.requestType,
        priority: body.priority ?? 'MEDIUM',
        status: 'OPEN',
        message: body.message.trim(),
      }),
    );

    if (body.transactionId) {
      const txnRepo = AppDataSource.getRepository(Transaction);
      const txn = await txnRepo.findOne({ where: { id: body.transactionId } });
      if (txn) {
        txn.status = TransactionStatus.NEEDS_INFO;
        txn.notes = body.message.trim();
        await txnRepo.save(txn);
      }
    }

    doc.reviewerNotes = body.message.trim();
    await AppDataSource.getRepository(Document).save(doc);

    await recordDocumentEvent({
      tenantId: doc.tenantId,
      documentId,
      eventType: 'CLARIFICATION_REQUESTED',
      actorKind: actorKindFromRole(user.role),
      actorId: user.sub,
      summary: `Requested: ${body.requestType.replace(/_/g, ' ').toLowerCase()}`,
      metadata: { requestType: body.requestType, priority: body.priority ?? 'MEDIUM' },
    });

    appNotify({
      tenantId: doc.tenantId,
      companyId: doc.companyId,
      type: 'INFO',
      title: 'Accountant needs information',
      message: body.message.trim().slice(0, 120),
      href: `/review/${doc.id}`,
    });

    const withRel = await AppDataSource.getRepository(DocumentClarification).findOne({
      where: { id: row.id },
      relations: { requestedBy: true },
    });
    created(res, toDto(withRel!));
  }),
);

router.post(
  '/:clarificationId/reply',
  requireAuth,
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const clarificationId = routeParam(req.params.clarificationId);
    const body = replySchema.parse(req.body);
    const doc = await documentsService.getById(documentId);
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);
    const user = req.user!;

    if (
      user.role !== UserRole.COMPANY_ADMIN &&
      user.role !== UserRole.COMPANY_USER
    ) {
      throw new ForbiddenError('Only company users can reply to clarification requests');
    }

    const repo = AppDataSource.getRepository(DocumentClarification);
    const row = await repo.findOne({ where: { id: clarificationId, documentId } });
    if (!row) throw new NotFoundError();

    row.reply = body.reply.trim();
    row.repliedById = user.sub;
    row.repliedAt = new Date();
    row.status = 'REPLIED';
    await repo.save(row);

    await recordDocumentEvent({
      tenantId: doc.tenantId,
      documentId,
      eventType: 'CLARIFICATION_REPLIED',
      actorKind: 'COMPANY',
      actorId: user.sub,
      metadata: { clarificationId },
    });

    const withRel = await repo.findOne({
      where: { id: row.id },
      relations: { requestedBy: true, repliedBy: true },
    });
    ok(res, toDto(withRel!));
  }),
);

router.post(
  '/:clarificationId/resolve',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const clarificationId = routeParam(req.params.clarificationId);
    const doc = await documentsService.getById(documentId);
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);
    const user = req.user!;

    const repo = AppDataSource.getRepository(DocumentClarification);
    const row = await repo.findOne({ where: { id: clarificationId, documentId } });
    if (!row) throw new NotFoundError();

    row.status = 'RESOLVED';
    row.resolvedById = user.sub;
    row.resolvedAt = new Date();
    await repo.save(row);

    await recordDocumentEvent({
      tenantId: doc.tenantId,
      documentId,
      eventType: 'CLARIFICATION_RESOLVED',
      actorKind: actorKindFromRole(user.role),
      actorId: user.sub,
      metadata: { clarificationId },
    });

    const withRel = await repo.findOne({
      where: { id: row.id },
      relations: { requestedBy: true, repliedBy: true, resolvedBy: true },
    });
    ok(res, toDto(withRel!));
  }),
);

export default router;
