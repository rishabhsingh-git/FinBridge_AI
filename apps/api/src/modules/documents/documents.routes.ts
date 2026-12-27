import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  AppDataSource,
  AuditAction,
  Company,
  Document,
  DocumentStatus,
  DocumentType,
  Transaction,
  UserRole,
} from '@fin-bridge/db';
import { FindOptionsWhere, In } from 'typeorm';
import {
  companyWhereClause,
  resolveCompanyIdsForList,
} from '../../core/company-access';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { appNotify } from '../../core/notify';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import {
  actorKindFromRole,
  recordDocumentEvent,
} from './document-events.service';
import { ForbiddenError, NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';
import {
  BUCKET,
  buildPublicUrl,
  buildStorageKey,
  presignGetUrl,
  presignPutUrl,
  putObject,
} from '../../core/storage';
import { documentsService, toDocumentDto } from './documents.service';
import documentCommentRoutes from './document-comments.routes';
import clarificationRoutes from './clarifications.routes';
import timelineRoutes from './timeline.routes';
import { logger } from '../../config/logger';

const router: Router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

const presignSchema = z.object({
  companyId: z.string().uuid(),
  fileName: z.string().min(1),
  mimeType: z.string().min(1),
  type: z.enum(['INVOICE', 'BANK_STATEMENT', 'SALARY_REGISTER', 'RECEIPT', 'MIS_REPORT', 'OTHER']),
});

router.post(
  '/presign-upload',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = presignSchema.parse(req.body);
    await documentsService.assertCompanyAccess(body.companyId, req.user!);
    const key = buildStorageKey({
      tenantId: req.user!.tenantId!,
      companyId: body.companyId,
      fileName: body.fileName,
    });
    const uploadUrl = await presignPutUrl({ key, mimeType: body.mimeType, expiresIn: 900 });
    ok(res, {
      uploadUrl,
      storageKey: key,
      publicUrl: buildPublicUrl(key),
      expiresInSeconds: 900,
    });
  }),
);

const createSchema = z.object({
  companyId: z.string().uuid(),
  type: z.enum(['INVOICE', 'BANK_STATEMENT', 'SALARY_REGISTER', 'RECEIPT', 'MIS_REPORT', 'OTHER']),
  originalName: z.string().min(1),
  mimeType: z.string().min(1),
  sizeBytes: z.number().int().positive(),
  storageKey: z.string().min(1),
  autoExtract: z.boolean().optional(),
});

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    await documentsService.assertCompanyAccess(body.companyId, req.user!);
    const docRepo = AppDataSource.getRepository(Document);
    const doc = await docRepo.save(
      docRepo.create({
        tenantId: req.user!.tenantId!,
        companyId: body.companyId,
        uploaderId: req.user!.sub,
        type: body.type as DocumentType,
        originalName: body.originalName,
        mimeType: body.mimeType,
        sizeBytes: body.sizeBytes,
        storageKey: body.storageKey,
        storageBucket: BUCKET,
        status: DocumentStatus.UPLOADED,
      }),
    );
    await audit({
      tenantId: doc.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.UPLOAD,
      entity: 'Document',
      entityId: doc.id,
    });

    appNotify({
      tenantId: doc.tenantId,
      companyId: doc.companyId,
      type: 'UPLOAD',
      title: 'Document uploaded',
      message: `${body.originalName} is queued for AI extraction.`,
      href: `/workspace/upload`,
    });

    if (body.autoExtract !== false && body.type === 'INVOICE') {
      documentsService
        .triggerExtraction(doc.id)
        .catch((err) => logger.error({ err }, 'background extraction error'));
    }

    created(res, await toDocumentDto(doc));
  }),
);

router.post(
  '/upload',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new NotFoundError('file missing in form-data');
    const companyId = req.body.companyId as string;
    const type = (req.body.type as DocumentType) ?? DocumentType.INVOICE;
    await documentsService.assertCompanyAccess(companyId, req.user!);
    const key = buildStorageKey({
      tenantId: req.user!.tenantId!,
      companyId,
      fileName: req.file.originalname,
    });
    await putObject({ key, body: req.file.buffer, mimeType: req.file.mimetype });

    const docRepo = AppDataSource.getRepository(Document);
    const doc = await docRepo.save(
      docRepo.create({
        tenantId: req.user!.tenantId!,
        companyId,
        uploaderId: req.user!.sub,
        type,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        storageKey: key,
        storageBucket: BUCKET,
        status: DocumentStatus.UPLOADED,
      }),
    );
    await audit({
      tenantId: doc.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.UPLOAD,
      entity: 'Document',
      entityId: doc.id,
      metadata: { fileName: req.file.originalname, size: req.file.size },
    });
    await recordDocumentEvent({
      tenantId: doc.tenantId,
      documentId: doc.id,
      eventType: 'UPLOAD_COMPLETED',
      actorKind: 'COMPANY',
      actorId: req.user!.sub,
      summary: `${req.file.originalname} uploaded`,
    });

    appNotify({
      tenantId: doc.tenantId,
      companyId: doc.companyId,
      type: 'UPLOAD',
      title: 'Document uploaded',
      message: `${req.file.originalname} is queued for AI extraction.`,
      href: `/workspace/upload`,
    });

    if (type === DocumentType.INVOICE) {
      documentsService
        .triggerExtraction(doc.id)
        .catch((err) => logger.error({ err }, 'background extraction error'));
    }

    created(res, await toDocumentDto(doc));
  }),
);

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const repo = AppDataSource.getRepository(Document);
    const where: FindOptionsWhere<Document> = {};

    if (user.role === UserRole.PLATFORM_ADMIN) {
      // unrestricted
    } else if (user.role === UserRole.FIRM_ADMIN) {
      where.tenantId = user.tenantId!;
    } else if (user.role === UserRole.ACCOUNTANT) {
      where.tenantId = user.tenantId!;
      const companyIds = await resolveCompanyIdsForList(
        user,
        req.query.companyId as string | undefined,
      );
      Object.assign(where, companyWhereClause(companyIds));
    } else {
      where.companyId = user.companyId!;
    }
    if (
      user.role === UserRole.FIRM_ADMIN &&
      req.query.companyId
    ) {
      where.companyId = req.query.companyId as string;
    }
    if (req.query.status) where.status = req.query.status as DocumentStatus;
    if (req.query.type) where.type = req.query.type as DocumentType;

    const limit = Math.min(Number(req.query.limit ?? 50), 200);
    const docs = await repo.find({
      where,
      order: { createdAt: 'DESC' },
      take: limit,
    });

    const companyIds = [...new Set(docs.map((d) => d.companyId))];
    const companies = companyIds.length
      ? await AppDataSource.getRepository(Company).find({ where: { id: In(companyIds) } })
      : [];
    const companyMap = new Map(companies.map((c) => [c.id, c.name]));

    const docIds = docs.map((d) => d.id);
    const txns = docIds.length
      ? await AppDataSource.getRepository(Transaction).find({
          where: { documentId: In(docIds) },
          order: { createdAt: 'DESC' },
        })
      : [];
    const txnByDoc = new Map<string, Transaction>();
    for (const t of txns) {
      if (!txnByDoc.has(t.documentId)) txnByDoc.set(t.documentId, t);
    }

    ok(
      res,
      await Promise.all(
        docs.map(async (d) => {
          const dto = await toDocumentDto(d);
          dto.companyName = companyMap.get(d.companyId) ?? undefined;
          const txn = txnByDoc.get(d.id);
          if (txn) dto.transactionStatus = txn.status;
          return dto;
        }),
      ),
    );
  }),
);

router.use('/:documentId/comments', documentCommentRoutes);
router.use('/:documentId/clarifications', clarificationRoutes);
router.use('/:documentId/timeline', timelineRoutes);

router.post(
  '/:id/review-opened',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Document);
    const doc = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!doc) throw new NotFoundError('Document not found');
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);
    await recordDocumentEvent({
      tenantId: doc.tenantId,
      documentId: doc.id,
      eventType: 'ACCOUNTANT_OPENED',
      actorKind: actorKindFromRole(req.user!.role),
      actorId: req.user!.sub,
    });
    ok(res, { recorded: true });
  }),
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Document);
    const doc = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!doc) throw new NotFoundError('Document not found');
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);
    ok(res, await toDocumentDto(doc, { withUrls: true }));
  }),
);

router.post(
  '/:id/extract',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Document);
    const doc = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!doc) throw new NotFoundError('Document not found');
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);

    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    await documentsService.triggerExtraction(doc.id, {
      actorId: req.user!.sub,
      reason,
      isRetry: doc.status !== DocumentStatus.UPLOADED,
    });
    const refreshed = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    ok(res, await toDocumentDto(refreshed!, { withUrls: true }));
  }),
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Document);
    const doc = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!doc) throw new NotFoundError('Document not found');
    if (req.user!.role === UserRole.ACCOUNTANT || req.user!.role === UserRole.COMPANY_USER) {
      throw new ForbiddenError();
    }
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);
    await repo.delete({ id: doc.id });
    await audit({
      tenantId: doc.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.DELETE,
      entity: 'Document',
      entityId: doc.id,
    });
    ok(res, { deleted: true });
  }),
);

export default router;
