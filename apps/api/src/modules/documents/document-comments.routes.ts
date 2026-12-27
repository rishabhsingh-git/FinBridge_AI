import { Router } from 'express';
import { z } from 'zod';
import { AppDataSource, AuditAction, DocumentComment, UserRole } from '@fin-bridge/db';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth } from '../../core/middleware/auth';
import { audit } from '../../core/audit';
import { ForbiddenError } from '../../core/errors';
import { documentsService } from './documents.service';

const router: Router = Router({ mergeParams: true });

const postSchema = z.object({
  body: z.string().min(1).max(4000),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const doc = await documentsService.getById(documentId);
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);

    const comments = await AppDataSource.getRepository(DocumentComment).find({
      where: { documentId },
      order: { createdAt: 'ASC' },
      relations: { author: true },
    });

    ok(
      res,
      comments.map((c) => ({
        id: c.id,
        documentId: c.documentId,
        authorId: c.authorId,
        authorName: c.author?.name ?? 'User',
        authorRole: c.author?.role ?? null,
        body: c.body,
        createdAt: c.createdAt.toISOString(),
      })),
    );
  }),
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const body = postSchema.parse(req.body);
    const doc = await documentsService.getById(documentId);
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);

    const user = req.user!;
    const allowed =
      user.role === UserRole.FIRM_ADMIN ||
      user.role === UserRole.ACCOUNTANT ||
      user.role === UserRole.COMPANY_ADMIN ||
      user.role === UserRole.COMPANY_USER;
    if (!allowed) throw new ForbiddenError();

    const comment = await AppDataSource.getRepository(DocumentComment).save(
      AppDataSource.getRepository(DocumentComment).create({
        tenantId: doc.tenantId,
        documentId,
        authorId: user.sub,
        body: body.body.trim(),
      }),
    );

    const withAuthor = await AppDataSource.getRepository(DocumentComment).findOne({
      where: { id: comment.id },
      relations: { author: true },
    });

    await audit({
      tenantId: doc.tenantId,
      actorId: user.sub,
      action: AuditAction.CREATE,
      entity: 'DocumentComment',
      entityId: comment.id,
      metadata: { documentId },
    });

    created(res, {
      id: comment.id,
      documentId,
      authorId: user.sub,
      authorName: withAuthor?.author?.name ?? 'User',
      authorRole: withAuthor?.author?.role ?? user.role,
      body: comment.body,
      createdAt: comment.createdAt.toISOString(),
    });
  }),
);

export default router;
