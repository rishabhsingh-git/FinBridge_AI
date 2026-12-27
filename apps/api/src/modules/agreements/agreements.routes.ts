import { Router } from 'express';
import { z } from 'zod';
import { AgreementStatus, UserRole } from '@fin-bridge/db';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { NotFoundError } from '../../core/errors';
import { getObjectBuffer } from '../../core/storage';
import { agreementsService, toAgreementDto } from './agreements.service';

const router: Router = Router();

const createSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, digits, hyphens only'),
  firmName: z.string().min(2).max(200),
  businessAddress: z.string().max(500).optional(),
  gstNumber: z.string().max(32).optional(),
  plan: z.enum(['STARTER', 'GROWTH', 'ENTERPRISE']),
  primaryAdminName: z.string().min(2).max(120),
  primaryAdminEmail: z.string().email(),
  signedBy: z.string().min(2).max(120),
  declarationAccepted: z.literal(true),
});

router.post(
  '/',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const agreement = await agreementsService.createDraft({
      body,
      actorId: req.user!.sub,
    });
    created(res, await toAgreementDto(agreement, { withUrls: true }));
  }),
);

router.get(
  '/',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const status = (req.query.status as AgreementStatus | undefined) ?? undefined;
    const open = req.query.open === '1' || req.query.open === 'true';
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const rows = open
      ? await agreementsService.listOpenForFirmCreation()
      : await agreementsService.list({ status, limit });
    ok(res, await Promise.all(rows.map((r) => toAgreementDto(r, { withUrls: true }))));
  }),
);

router.get(
  '/:id',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const a = await agreementsService.get(routeParam(req.params.id));
    ok(res, await toAgreementDto(a, { withUrls: true }));
  }),
);

/**
 * Streams the agreement PDF directly back to the client with an attachment
 * Content-Disposition. No presigned S3/MinIO URLs are exposed — the API
 * fetches the object server-side and pipes the bytes through.
 */
router.get(
  '/:id/download',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const a = await agreementsService.get(routeParam(req.params.id));
    const key = a.agreementPdfKey ?? a.signedPdfKey;
    if (!key) throw new NotFoundError('Agreement has no PDF on file');

    const safeFirm = a.firmName.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/-+/g, '-');
    const filename = `FinBridge-Agreement-${safeFirm}-${a.id.slice(0, 8)}.pdf`;

    const buffer = await getObjectBuffer(key);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length.toString());
    res.setHeader('Cache-Control', 'private, no-store');
    res.end(buffer);
  }),
);

export default router;
