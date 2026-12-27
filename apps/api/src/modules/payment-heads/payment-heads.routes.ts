import { Router } from 'express';
import { z } from 'zod';
import { AppDataSource, AuditAction, PaymentHead, UserRole } from '@fin-bridge/db';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles, requireTenant } from '../../core/middleware/auth';
import { audit } from '../../core/audit';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../core/errors';
import {
  applyInternalClassification,
  buildClassificationPreview,
} from './payment-head-ai';

const router: Router = Router();

function toNode(h: PaymentHead, children: PaymentHead[] = []) {
  return {
    id: h.id,
    name: h.name,
    code: h.code,
    description: h.description ?? null,
    parentId: h.parentId ?? null,
    businessType: h.businessType ?? null,
    commonVendors: h.vendorPatterns ?? [],
    smartCategorization: h.isActive,
    applicableIndustries: h.applicableIndustries ?? [],
    children: children.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      description: c.description ?? null,
      parentId: c.parentId ?? null,
      businessType: c.businessType ?? null,
      commonVendors: c.vendorPatterns ?? [],
      smartCategorization: c.isActive,
      applicableIndustries: c.applicableIndustries ?? h.applicableIndustries ?? [],
    })),
  };
}

const vendorsArray = z
  .union([z.array(z.string()), z.string()])
  .optional()
  .transform((v) => {
    if (!v) return [];
    if (Array.isArray(v)) return v.map((s) => s.trim()).filter(Boolean);
    return v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  });

const createSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(1).max(60),
  description: z.string().optional(),
  parentId: z.string().uuid().optional().nullable(),
  businessType: z.string().optional().nullable(),
  commonVendors: vendorsArray,
  smartCategorization: z.boolean().optional(),
  applicableIndustries: z.array(z.string()).optional(),
});

const updateSchema = createSchema.partial();

const previewSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(1).max(60),
  description: z.string().optional(),
  businessType: z.string().optional().nullable(),
  commonVendors: vendorsArray,
});

router.post(
  '/classification-preview',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = previewSchema.parse(req.body);
    ok(
      res,
      buildClassificationPreview({
        name: body.name,
        code: body.code.toUpperCase(),
        description: body.description,
        businessType: body.businessType,
        commonVendors: body.commonVendors,
      }),
    );
  }),
);

router.get(
  '/',
  requireAuth,
  requireTenant,
  asyncHandler(async (req, res) => {
    const heads = await AppDataSource.getRepository(PaymentHead).find({
      where: { tenantId: req.user!.tenantId! },
      order: { name: 'ASC' },
    });
    const tree = heads
      .filter((h) => !h.parentId)
      .map((parent) => toNode(parent, heads.filter((h) => h.parentId === parent.id)));
    ok(res, tree);
  }),
);

router.post(
  '/',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const repo = AppDataSource.getRepository(PaymentHead);
    let parentHead: PaymentHead | null = null;
    if (body.parentId) {
      parentHead = await repo.findOne({ where: { id: body.parentId } });
      if (!parentHead || parentHead.tenantId !== req.user!.tenantId) {
        throw new BadRequestError('Invalid parent category');
      }
      if (body.name.trim().toLowerCase() === parentHead.name.trim().toLowerCase()) {
        throw new BadRequestError(
          'Sub-category name must be different from the main category name',
        );
      }
    }

    const draft = repo.create({
      name: body.name,
      code: body.code.toUpperCase(),
      description: body.description,
      parentId: body.parentId ?? undefined,
      businessType: body.businessType ?? parentHead?.businessType ?? undefined,
      isActive: body.smartCategorization ?? true,
      tenantId: req.user!.tenantId!,
    });
    if (body.applicableIndustries?.length) {
      draft.applicableIndustries = body.applicableIndustries;
    } else if (parentHead?.applicableIndustries?.length) {
      draft.applicableIndustries = parentHead.applicableIndustries;
    }
    applyInternalClassification(draft, body.commonVendors ?? []);

    const h = await repo.save(draft);
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.CREATE,
      entity: 'PaymentHead',
      entityId: h.id,
      metadata: { name: h.name, code: h.code, parentId: h.parentId ?? null },
    });
    created(res, toNode(h));
  }),
);

router.patch(
  '/:id',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const repo = AppDataSource.getRepository(PaymentHead);
    const head = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!head) throw new NotFoundError('Payment head not found');
    if (head.tenantId !== req.user!.tenantId) throw new ForbiddenError();

    if (body.parentId !== undefined && body.parentId) {
      if (body.parentId === head.id) throw new BadRequestError('Head cannot be its own parent');
      const parent = await repo.findOne({ where: { id: body.parentId } });
      if (!parent || parent.tenantId !== head.tenantId) {
        throw new BadRequestError('Invalid parent head');
      }
    }

    if (body.name !== undefined) head.name = body.name;
    if (body.code !== undefined) head.code = body.code.toUpperCase();
    if (body.description !== undefined) head.description = body.description ?? undefined;
    if (body.parentId !== undefined) head.parentId = body.parentId ?? undefined;
    if (body.businessType !== undefined) head.businessType = body.businessType ?? undefined;
    if (body.smartCategorization !== undefined) head.isActive = body.smartCategorization;
    if (body.applicableIndustries !== undefined) {
      head.applicableIndustries = body.applicableIndustries;
    }

    const vendors =
      body.commonVendors !== undefined ? body.commonVendors : (head.vendorPatterns ?? []);
    applyInternalClassification(head, vendors);

    await repo.save(head);
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.UPDATE,
      entity: 'PaymentHead',
      entityId: head.id,
      metadata: body,
    });
    ok(res, toNode(head));
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const id = routeParam(req.params.id);
    const repo = AppDataSource.getRepository(PaymentHead);
    const head = await repo.findOne({ where: { id } });
    if (!head) throw new NotFoundError('Payment head not found');
    if (head.tenantId !== req.user!.tenantId) throw new ForbiddenError();
    const childCount = await repo.count({ where: { parentId: id } });
    if (childCount > 0) {
      throw new BadRequestError('Delete sub-heads first');
    }
    await repo.delete({ id });
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.DELETE,
      entity: 'PaymentHead',
      entityId: id,
    });
    ok(res, { deleted: true });
  }),
);

export default router;
