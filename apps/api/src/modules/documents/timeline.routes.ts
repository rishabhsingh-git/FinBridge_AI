import { Router } from 'express';
import { asyncHandler, ok, routeParam } from '../../core/http';
import { requireAuth } from '../../core/middleware/auth';
import { documentsService } from './documents.service';
import { listDocumentTimeline } from './document-events.service';

const router: Router = Router({ mergeParams: true });

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.documentId);
    const doc = await documentsService.getById(documentId);
    await documentsService.assertCompanyAccess(doc.companyId, req.user!);
    const events = await listDocumentTimeline(documentId);
    ok(res, events);
  }),
);

export default router;
