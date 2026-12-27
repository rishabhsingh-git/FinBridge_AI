import { Router } from 'express';
import { z } from 'zod';
import { AppDataSource, Document, PaymentHead } from '@fin-bridge/db';
import { asyncHandler, ok } from '../../core/http';
import { requireAuth } from '../../core/middleware/auth';
import { NotFoundError } from '../../core/errors';
import { aiBridge } from '../ai-bridge/ai-bridge.client';
import { documentsService } from '../documents/documents.service';

const router: Router = Router();

const askSchema = z.object({
  documentId: z.string().uuid(),
  transactionId: z.string().uuid().optional(),
  question: z.string().min(1),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .default([]),
});

router.post(
  '/ask',
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = askSchema.parse(req.body);
    const doc = await AppDataSource.getRepository(Document).findOne({
      where: { id: body.documentId },
    });
    if (!doc) throw new NotFoundError('Document not found');
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);

    const heads = await AppDataSource.getRepository(PaymentHead).find({
      where: { tenantId: doc.tenantId },
    });

    const result = await aiBridge.copilot({
      documentId: doc.id,
      transactionId: body.transactionId,
      history: body.history,
      question: body.question,
      context: {
        extractedData: (doc.extractedData ?? undefined) as Record<string, unknown> | undefined,
        paymentHeads: heads.map((h) => ({ code: h.code, name: h.name })),
      },
    });
    ok(res, result);
  }),
);

export default router;
