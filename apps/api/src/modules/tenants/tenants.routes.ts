import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import {
  Agreement,
  AgreementStatus,
  AppDataSource,
  AuditLog,
  Company,
  Document,
  DocumentStatus,
  Subscription,
  Tenant,
  TenantPlan,
  TenantStatus,
  User,
  UserRole,
  UserStatus,
} from '@fin-bridge/db';
import type { TenantDto } from '@fin-bridge/types';
import { MoreThan, Not } from 'typeorm';
import { Transaction, TransactionStatus } from '@fin-bridge/db';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';
import { AuditAction } from '@fin-bridge/db';
import { env } from '../../config/env';
import {
  PLAN_CODE_TO_TENANT_PLAN,
  TENANT_PLAN_TO_PLAN_CODE,
} from '../billing/plans';
import { limitsForPlan } from '../billing/plan-limits';
import { billingService } from '../billing/billing.service';
import { isRazorpayConfigured } from '../billing/razorpay.client';
import { aiBridge } from '../ai-bridge/ai-bridge.client';
import { agreementsService } from '../agreements/agreements.service';
import { putObject } from '../../core/storage';
import { logger } from '../../config/logger';

const router: Router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

function startOfMonth(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function webAppOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? env.API_CORS_ORIGIN ?? 'http://localhost:3001').replace(
    /\/$/,
    '',
  );
}

async function loadTenantMetrics(tenantId: string): Promise<NonNullable<TenantDto['metrics']>> {
  const monthStart = startOfMonth();
  const [companyCount, userCount, accountantCount, documentsThisMonth, aiExtractions, txnsApproved, storageRow, sub] =
    await Promise.all([
      AppDataSource.getRepository(Company).count({ where: { tenantId } }),
      AppDataSource.getRepository(User).count({ where: { tenantId } }),
      AppDataSource.getRepository(User).count({ where: { tenantId, role: UserRole.ACCOUNTANT } }),
      AppDataSource.getRepository(Document).count({
        where: { tenantId, createdAt: MoreThan(monthStart) },
      }),
      AppDataSource.getRepository(Document).count({
        where: { tenantId, status: Not(DocumentStatus.UPLOADED) },
      }),
      AppDataSource.getRepository(Transaction).count({
        where: {
          tenantId,
          status: TransactionStatus.APPROVED,
          reviewedAt: MoreThan(monthStart),
        },
      }),
      AppDataSource.getRepository(Document)
        .createQueryBuilder('d')
        .select('COALESCE(SUM(d.sizeBytes), 0)', 'total')
        .where('d.tenantId = :tenantId', { tenantId })
        .getRawOne<{ total: string }>(),
      AppDataSource.getRepository(Subscription).findOne({
        where: { tenantId },
        order: { createdAt: 'DESC' },
      }),
    ]);

  const tenant = await AppDataSource.getRepository(Tenant).findOne({ where: { id: tenantId } });
  const planCode = tenant ? TENANT_PLAN_TO_PLAN_CODE[tenant.plan] : 'GROWTH';
  const limits = limitsForPlan(planCode);

  // AI usage breakdown — derived from audit_logs so any future feature that
  // emits `audit({action: EXTRACT})` is automatically included.
  const auditRepo = AppDataSource.getRepository(AuditLog);
  const [extractTotal, extractThisMonth, byEntityRows, recent] = await Promise.all([
    auditRepo.count({ where: { tenantId, action: AuditAction.EXTRACT } }),
    auditRepo.count({
      where: { tenantId, action: AuditAction.EXTRACT, createdAt: MoreThan(monthStart) },
    }),
    auditRepo
      .createQueryBuilder('a')
      .select('a.entity', 'entity')
      .addSelect('COUNT(*)::int', 'count')
      .where('a.tenantId = :tenantId', { tenantId })
      .andWhere('a.action = :action', { action: AuditAction.EXTRACT })
      .groupBy('a.entity')
      .orderBy('count', 'DESC')
      .getRawMany<{ entity: string; count: number }>(),
    auditRepo
      .createQueryBuilder('a')
      .leftJoin(User, 'u', 'u.id = a."actorId"')
      .select(['a.id AS id', 'a.entity AS entity', 'a."entityId" AS "entityId"', 'u.name AS "actorName"', 'a."createdAt" AS "createdAt"', 'a.metadata AS metadata'])
      .where('a.tenantId = :tenantId', { tenantId })
      .andWhere('a.action = :action', { action: AuditAction.EXTRACT })
      .orderBy('a."createdAt"', 'DESC')
      .limit(15)
      .getRawMany<{
        id: string;
        entity: string;
        entityId: string | null;
        actorName: string | null;
        createdAt: Date;
        metadata: Record<string, unknown> | null;
      }>(),
  ]);

  return {
    companyCount,
    userCount,
    accountantCount,
    documentsThisMonth,
    invoicesProcessed: documentsThisMonth,
    aiExtractions,
    storageBytes: Number(storageRow?.total ?? 0),
    txnsApprovedThisMonth: txnsApproved,
    subscriptionStatus: sub?.status ?? null,
    invoiceLimit: limits.maxExtractionsPerMonth,
    storageLimitGb: limits.maxStorageGb,
    aiUsage: {
      total: extractTotal,
      thisMonth: extractThisMonth,
      limit: limits.maxExtractionsPerMonth,
      byEntity: byEntityRows.map((r) => ({ entity: r.entity, count: Number(r.count) })),
      recent: recent.map((r) => ({
        id: r.id,
        entity: r.entity,
        entityId: r.entityId,
        actorName: r.actorName,
        createdAt: new Date(r.createdAt).toISOString(),
        metadata: (r.metadata as Record<string, unknown> | null) ?? {},
      })),
    },
  };
}

function toDto(t: Tenant, metrics?: TenantDto['metrics']): TenantDto {
  return {
    id: t.id,
    slug: t.slug,
    name: t.name,
    legalName: t.legalName ?? null,
    primaryContactEmail: t.primaryContactEmail ?? null,
    plan: t.plan,
    status: t.status,
    branding: t.branding ?? {},
    createdAt: t.createdAt.toISOString(),
    metrics,
  };
}

router.get(
  '/',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (_req, res) => {
    const tenants = await AppDataSource.getRepository(Tenant).find({
      order: { createdAt: 'DESC' },
    });
    const withMetrics = await Promise.all(
      tenants.map(async (t) => toDto(t, await loadTenantMetrics(t.id))),
    );
    ok(res, withMetrics);
  }),
);

/**
 * Extract the subscription plan from an uploaded signed agreement PDF.
 * Used during Create Firm so the platform admin can see what AI detected
 * before finalising the tenant.
 */
router.post(
  '/extract-plan',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  upload.single('file'),
  asyncHandler(async (req, res) => {
    const agreementId = req.body.agreementId as string | undefined;
    if (!agreementId) throw new BadRequestError('agreementId is required');

    const agreement = await AppDataSource.getRepository(Agreement).findOne({
      where: { id: agreementId },
    });
    if (!agreement) throw new NotFoundError('Agreement not found');

    let storageKey: string;
    let mimeType: string;
    let fileName: string;

    if (req.file) {
      // Use the freshly uploaded signed PDF
      const ext = req.file.originalname.split('.').pop() ?? 'pdf';
      storageKey = agreementsService.buildSignedKey(agreementId, ext);
      await putObject({
        key: storageKey,
        body: req.file.buffer,
        mimeType: req.file.mimetype || 'application/pdf',
      });
      mimeType = req.file.mimetype || 'application/pdf';
      fileName = req.file.originalname;

      agreement.signedPdfKey = storageKey;
      await AppDataSource.getRepository(Agreement).save(agreement);
    } else if (agreement.agreementPdfKey) {
      // Fall back to the platform-generated agreement PDF
      storageKey = agreement.agreementPdfKey;
      mimeType = 'application/pdf';
      fileName = `agreement-${agreement.id}.pdf`;
    } else {
      throw new BadRequestError('No PDF available for extraction');
    }

    const result = await aiBridge.agreementExtract({
      agreementId: agreement.id,
      storageKey,
      mimeType,
      fileName,
    });

    agreement.aiExtraction = result as unknown as Record<string, unknown>;
    agreement.extractionConfidence = result.overallConfidence ?? 0;
    await AppDataSource.getRepository(Agreement).save(agreement);

    const detectedPlan = result.selectedPlan?.value ?? null;
    const planToUse =
      detectedPlan && (detectedPlan === 'STARTER' || detectedPlan === 'GROWTH' || detectedPlan === 'ENTERPRISE')
        ? detectedPlan
        : TENANT_PLAN_TO_PLAN_CODE[agreement.plan];

    await audit({
      actorId: req.user!.sub,
      action: AuditAction.EXTRACT,
      entity: 'Agreement',
      entityId: agreement.id,
      metadata: {
        model: result.model,
        confidence: result.overallConfidence,
        detectedPlan,
        appliedPlan: planToUse,
      },
    });

    ok(res, {
      plan: planToUse,
      confidence: result.overallConfidence ?? 0,
      signaturePresent: Boolean(result.signaturePresent),
      reasoning: result.reasoning || '',
    });
  }),
);

const createSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, digits, hyphens only'),
  name: z.string().min(2).max(200),
  legalName: z.string().optional(),
  primaryContactEmail: z.string().email().optional(),
  status: z.enum(['ACTIVE', 'TRIAL', 'SUSPENDED', 'CHURNED']).optional(),
  adminEmail: z.string().email(),
  adminName: z.string().min(2),
  adminPassword: z.string().min(6).optional(),
  agreementId: z.string().uuid(),
});

router.post(
  '/',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const tenantRepo = AppDataSource.getRepository(Tenant);
    const userRepo = AppDataSource.getRepository(User);
    const agreementRepo = AppDataSource.getRepository(Agreement);

    const exists = await tenantRepo.findOne({ where: { slug: body.slug } });
    if (exists) throw new ConflictError('Tenant slug already taken');

    // Agreement must exist and not already be consumed.
    const agreement = await agreementRepo.findOne({ where: { id: body.agreementId } });
    if (!agreement) throw new NotFoundError('Agreement not found');
    if (agreement.provisionedTenantId) {
      throw new ConflictError('Agreement is already linked to a firm');
    }

    // Plan is whatever AI most recently extracted — never trusted from the form.
    const ai = agreement.aiExtraction as
      | { selectedPlan?: { value?: string; confidence?: number } }
      | null;
    const extractedPlan = ai?.selectedPlan?.value;
    const planCode =
      extractedPlan === 'STARTER' || extractedPlan === 'GROWTH' || extractedPlan === 'ENTERPRISE'
        ? extractedPlan
        : TENANT_PLAN_TO_PLAN_CODE[agreement.plan];

    const tempPassword = body.adminPassword ?? `Fb-${randomBytes(4).toString('hex')}!`;
    const adminEmail = body.adminEmail.toLowerCase().trim();

    if (await userRepo.findOne({ where: { email: adminEmail } })) {
      throw new ConflictError('A user with this admin email already exists');
    }

    const tenant = await tenantRepo.save(
      tenantRepo.create({
        slug: body.slug,
        name: body.name,
        legalName: body.legalName,
        primaryContactEmail: body.primaryContactEmail ?? adminEmail,
        plan: PLAN_CODE_TO_TENANT_PLAN[planCode],
        status: (body.status as TenantStatus) ?? TenantStatus.ACTIVE,
      }),
    );

    const adminUser = await userRepo.save(
      userRepo.create({
        email: adminEmail,
        passwordHash: await bcrypt.hash(tempPassword, 10),
        name: body.adminName,
        role: UserRole.FIRM_ADMIN,
        status: UserStatus.ACTIVE,
        tenantId: tenant.id,
      }),
    );

    // Insert a local Subscription row in PENDING state. No Razorpay calls yet —
    // the firm admin triggers the Order checkout on first login via the
    // SubscriptionGate, which is when the real Razorpay SDK overlay opens.
    const subscription = await billingService.createLocalSubscription({
      tenantId: tenant.id,
      plan: planCode,
      interval: 'MONTHLY',
    });

    // Mark the agreement as consumed.
    agreement.provisionedTenantId = tenant.id;
    agreement.provisionedAdminUserId = adminUser.id;
    agreement.provisionedAt = new Date();
    agreement.status = AgreementStatus.PROVISIONED;
    await agreementRepo.save(agreement);

    const setupLink = `${webAppOrigin()}/login?email=${encodeURIComponent(adminEmail)}`;

    await audit({
      actorId: req.user!.sub,
      action: AuditAction.PROVISION,
      entity: 'Tenant',
      entityId: tenant.id,
      tenantId: tenant.id,
      metadata: {
        adminUserId: adminUser.id,
        agreementId: agreement.id,
        plan: planCode,
        extractedFromAi: Boolean(extractedPlan),
        confidence: ai?.selectedPlan?.confidence ?? 0,
        setupLink,
      },
    });

    logger.info(
      { tenantId: tenant.id, plan: planCode },
      'tenant provisioned from agreement',
    );

    created(res, {
      tenant: toDto(tenant, await loadTenantMetrics(tenant.id)),
      adminUserId: adminUser.id,
      setupLink,
      inviteEmail: adminEmail,
      temporaryPassword: tempPassword,
      extractedPlan: extractedPlan ?? undefined,
      extractionConfidence: ai?.selectedPlan?.confidence ?? 0,
      razorpay: null,
      subscriptionId: subscription.id,
    });
  }),
);

const meUpdateSchema = z.object({
  name: z.string().min(2).optional(),
  legalName: z.string().nullable().optional(),
  primaryContactEmail: z.string().email().nullable().optional(),
  branding: z.record(z.unknown()).optional(),
});

router.get(
  '/me',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const tenant = await AppDataSource.getRepository(Tenant).findOne({
      where: { id: req.user!.tenantId! },
    });
    if (!tenant) throw new NotFoundError('Tenant not found');
    ok(res, toDto(tenant, await loadTenantMetrics(tenant.id)));
  }),
);

router.patch(
  '/me',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = meUpdateSchema.parse(req.body);
    const tenantRepo = AppDataSource.getRepository(Tenant);
    const tenant = await tenantRepo.findOne({ where: { id: req.user!.tenantId! } });
    if (!tenant) throw new NotFoundError('Tenant not found');
    if (body.name !== undefined) tenant.name = body.name;
    if (body.legalName !== undefined) tenant.legalName = body.legalName ?? undefined;
    if (body.primaryContactEmail !== undefined)
      tenant.primaryContactEmail = body.primaryContactEmail ?? undefined;
    if (body.branding !== undefined) tenant.branding = body.branding;
    await tenantRepo.save(tenant);
    await audit({
      actorId: req.user!.sub,
      tenantId: tenant.id,
      action: AuditAction.UPDATE,
      entity: 'Tenant',
      entityId: tenant.id,
      metadata: body,
    });
    ok(res, toDto(tenant, await loadTenantMetrics(tenant.id)));
  }),
);

router.get(
  '/:id',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const tenant = await AppDataSource.getRepository(Tenant).findOne({
      where: { id: routeParam(req.params.id) },
    });
    if (!tenant) throw new NotFoundError('Tenant not found');
    if (
      req.user!.role === UserRole.FIRM_ADMIN &&
      tenant.id !== req.user!.tenantId
    ) {
      throw new NotFoundError('Tenant not found');
    }
    const metrics =
      req.user!.role === UserRole.PLATFORM_ADMIN
        ? await loadTenantMetrics(tenant.id)
        : undefined;
    ok(res, toDto(tenant, metrics));
  }),
);

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  legalName: z.string().optional(),
  primaryContactEmail: z.string().email().optional(),
  plan: z.enum(['STARTER', 'GROWTH', 'ENTERPRISE']).optional(),
  status: z.enum(['ACTIVE', 'TRIAL', 'SUSPENDED', 'CHURNED']).optional(),
  branding: z.record(z.unknown()).optional(),
});

router.patch(
  '/:id',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const tenantRepo = AppDataSource.getRepository(Tenant);
    const tenant = await tenantRepo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!tenant) throw new NotFoundError('Tenant not found');
    if (body.plan) {
      tenant.plan =
        body.plan === 'STARTER'
          ? TenantPlan.STARTER
          : body.plan === 'ENTERPRISE'
            ? TenantPlan.ENTERPRISE
            : TenantPlan.GROWTH;
    }
    if (body.name !== undefined) tenant.name = body.name;
    if (body.legalName !== undefined) tenant.legalName = body.legalName;
    if (body.primaryContactEmail !== undefined)
      tenant.primaryContactEmail = body.primaryContactEmail;
    if (body.status !== undefined) tenant.status = body.status as TenantStatus;
    if (body.branding !== undefined) tenant.branding = body.branding;
    await tenantRepo.save(tenant);
    await audit({
      actorId: req.user!.sub,
      tenantId: tenant.id,
      action: AuditAction.UPDATE,
      entity: 'Tenant',
      entityId: tenant.id,
      metadata: body,
    });
    ok(res, toDto(tenant, await loadTenantMetrics(tenant.id)));
  }),
);

export default router;
