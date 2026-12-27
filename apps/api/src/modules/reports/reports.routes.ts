import { Router } from 'express';
import { z } from 'zod';
import {
  AppDataSource,
  AuditAction,
  Company,
  MISReport,
  MISReportStatus,
  PaymentHead,
  Transaction,
  TransactionStatus,
  User,
  UserRole,
} from '@fin-bridge/db';
import { Between, FindOptionsWhere, In } from 'typeorm';
import { resolveCompanyIdsForList } from '../../core/company-access';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';
import { presignGetUrl } from '../../core/storage';
import { documentsService } from '../documents/documents.service';
import { aiBridge } from '../ai-bridge/ai-bridge.client';

const router: Router = Router();

const createSchema = z.object({
  companyId: z.string().uuid(),
  title: z.string().min(2),
  period: z.string().regex(/^\d{4}-\d{2}$/),
  storageKey: z.string().optional(),
  summary: z.record(z.number()).optional(),
  highlights: z.object({ bullets: z.array(z.string()).optional() }).optional(),
});

function toDto(
  r: MISReport,
  opts: { company?: Company; accountant?: User; downloadUrl?: string | null } = {},
) {
  return {
    id: r.id,
    tenantId: r.tenantId,
    companyId: r.companyId,
    companyName: opts.company?.name ?? r.company?.name ?? undefined,
    accountantId: r.accountantId,
    accountantName: opts.accountant?.name ?? r.accountant?.name ?? undefined,
    title: r.title,
    period: r.period,
    storageKey: r.storageKey ?? null,
    downloadUrl: opts.downloadUrl ?? null,
    status: r.status,
    summary: r.summary ?? null,
    highlights: r.highlights ?? null,
    publishedAt: r.publishedAt?.toISOString() ?? null,
    publishedById: r.publishedById ?? null,
    createdAt: r.createdAt.toISOString(),
  };
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const repo = AppDataSource.getRepository(MISReport);
    const where: FindOptionsWhere<MISReport> = {};

    if (user.role === UserRole.FIRM_ADMIN) {
      where.tenantId = user.tenantId!;
      if (req.query.companyId) where.companyId = req.query.companyId as string;
    } else if (user.role === UserRole.ACCOUNTANT) {
      where.tenantId = user.tenantId!;
      const companyIds = await resolveCompanyIdsForList(
        user,
        req.query.companyId as string | undefined,
      );
      Object.assign(where, companyIds !== null ? { companyId: In(companyIds.length ? companyIds : ['00000000-0000-0000-0000-000000000000']) } : {});
    } else if (user.companyId) {
      where.companyId = user.companyId;
      where.status = MISReportStatus.PUBLISHED;
    }

    const reports = await repo.find({
      where,
      order: { period: 'DESC', createdAt: 'DESC' },
      take: 100,
      relations: { company: true, accountant: true },
    });

    const enriched = await Promise.all(
      reports.map(async (r) =>
        toDto(r, {
          company: r.company,
          accountant: r.accountant,
          downloadUrl: r.storageKey
            ? await presignGetUrl(r.storageKey, 900).catch(() => null)
            : null,
        }),
      ),
    );
    ok(res, enriched);
  }),
);

router.post(
  '/',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT),
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    await documentsService.assertCompanyAccess(body.companyId, req.user!);
    const repo = AppDataSource.getRepository(MISReport);
    const report = await repo.save(
      repo.create({
        tenantId: req.user!.tenantId!,
        companyId: body.companyId,
        accountantId: req.user!.sub,
        title: body.title,
        period: body.period,
        storageKey: body.storageKey,
        summary: body.summary ?? null,
        highlights: body.highlights ?? null,
      }),
    );
    created(res, toDto(report));
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT),
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(MISReport);
    const report = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!report) throw new NotFoundError();
    if (report.tenantId !== req.user!.tenantId) throw new ForbiddenError();
    if (report.accountantId !== req.user!.sub) throw new ForbiddenError();
    if (report.status === MISReportStatus.PUBLISHED) {
      throw new ForbiddenError('Cannot delete a published report');
    }
    await repo.delete({ id: report.id });
    await audit({
      tenantId: report.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.DELETE,
      entity: 'MISReport',
      entityId: report.id,
    });
    ok(res, { deleted: true });
  }),
);

/**
 * AI-drafted MIS — accountant clicks one button, AI aggregates approved
 * transactions for the period and drafts insights. Returns a new DRAFT report.
 */
const aiDraftSchema = z.object({
  companyId: z.string().uuid(),
  period: z.string().regex(/^\d{4}-\d{2}$/),
});

router.post(
  '/ai-draft',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = aiDraftSchema.parse(req.body);
    await documentsService.assertCompanyAccess(body.companyId, req.user!);

    const company = await AppDataSource.getRepository(Company).findOne({
      where: { id: body.companyId },
    });
    if (!company) throw new NotFoundError('Company not found');

    // Period bounds
    const [yStr, mStr] = body.period.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const txns = await AppDataSource.getRepository(Transaction).find({
      where: {
        companyId: body.companyId,
        status: TransactionStatus.APPROVED,
        invoiceDate: Between(start, end),
      },
      take: 500,
    });

    const headIds = Array.from(
      new Set(
        txns.flatMap((t) => [t.paymentHeadId, t.subHeadId].filter(Boolean) as string[]),
      ),
    );
    const heads = headIds.length
      ? await AppDataSource.getRepository(PaymentHead).find({ where: { id: In(headIds) } })
      : [];
    const headMap = new Map(heads.map((h) => [h.id, h.name]));

    const aiResult = await aiBridge
      .misDraft({
        companyId: body.companyId,
        companyName: company.name,
        period: body.period,
        transactions: txns.map((t) => ({
          vendor: t.vendor ?? null,
          paymentHead: t.paymentHeadId ? headMap.get(t.paymentHeadId) ?? null : null,
          subHead: t.subHeadId ? headMap.get(t.subHeadId) ?? null : null,
          totalAmount: Number(t.totalAmount ?? 0),
          taxAmount: Number(t.taxAmount ?? 0),
          invoiceDate: t.invoiceDate ? new Date(t.invoiceDate).toISOString().slice(0, 10) : null,
          currency: t.currency,
        })),
      })
      .catch((err) => {
        throw new BadRequestError(
          'AI draft generation failed: ' + (err?.message ?? 'unknown'),
        );
      });

    const repo = AppDataSource.getRepository(MISReport);
    const report = await repo.save(
      repo.create({
        tenantId: req.user!.tenantId!,
        companyId: body.companyId,
        accountantId: req.user!.sub,
        title: aiResult.title,
        period: body.period,
        summary: aiResult.summary as unknown as Record<string, unknown>,
        highlights: {
          bullets: aiResult.highlights,
          narrative: aiResult.narrative,
          aiModel: aiResult.model,
          aiLatencyMs: aiResult.latencyMs,
        } as unknown as Record<string, unknown>,
      }),
    );
    await audit({
      tenantId: report.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.CREATE,
      entity: 'MISReport',
      entityId: report.id,
      metadata: { aiGenerated: true, transactionCount: txns.length },
    });
    created(res, toDto(report));
  }),
);

/**
 * Accountant submits a DRAFT report for firm-admin publication.
 */
router.post(
  '/:id/submit-for-publication',
  requireAuth,
  requireRoles(UserRole.ACCOUNTANT),
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(MISReport);
    const report = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!report) throw new NotFoundError();
    if (report.tenantId !== req.user!.tenantId) throw new ForbiddenError();
    if (report.status !== MISReportStatus.DRAFT) {
      throw new BadRequestError('Only DRAFT reports can be submitted for publication');
    }
    report.status = MISReportStatus.AWAITING_PUBLICATION;
    await repo.save(report);
    await audit({
      tenantId: report.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.UPDATE,
      entity: 'MISReport',
      entityId: report.id,
      metadata: { submittedForPublication: true },
    });
    ok(res, toDto(report));
  }),
);

router.post(
  '/:id/publish',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(MISReport);
    const report = await repo.findOne({
      where: { id: routeParam(req.params.id) },
      relations: { company: true, accountant: true },
    });
    if (!report) throw new NotFoundError();
    const user = req.user!;
    if (report.tenantId !== user.tenantId) throw new ForbiddenError();
    if (report.status === MISReportStatus.PUBLISHED) {
      throw new BadRequestError('Report is already published');
    }
    report.status = MISReportStatus.PUBLISHED;
    report.publishedAt = new Date();
    report.publishedById = user.sub;
    await repo.save(report);
    await audit({
      tenantId: report.tenantId,
      actorId: req.user!.sub,
      action: AuditAction.PUBLISH,
      entity: 'MISReport',
      entityId: report.id,
    });
    ok(
      res,
      toDto(report, {
        downloadUrl: report.storageKey
          ? await presignGetUrl(report.storageKey, 900).catch(() => null)
          : null,
      }),
    );
  }),
);

export default router;
