import { Router } from 'express';
import {
  AppDataSource,
  Assignment,
  AuditLog,
  Company,
  Document,
  DocumentClarification,
  DocumentStatus,
  MISReport,
  PaymentHead,
  Tenant,
  Transaction,
  TransactionStatus,
  User,
  UserRole,
} from '@fin-bridge/db';
import { Between, In, IsNull, MoreThan, Not } from 'typeorm';
import { asyncHandler, ok } from '../../core/http';
import { requireAuth } from '../../core/middleware/auth';
import { ForbiddenError } from '../../core/errors';

const router: Router = Router();

function startOfMonth(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

function startOfDay(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function startOfWeek(): Date {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  return d;
}

router.get(
  '/platform',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user!.role !== UserRole.PLATFORM_ADMIN) throw new ForbiddenError();

    const [
      totalTenants,
      activeTenants,
      trialTenants,
      totalCompanies,
      totalUsers,
      monthlyDocs,
      aiExtractions,
      monthlyApproved,
      recent,
      activityRows,
    ] = await Promise.all([
      AppDataSource.getRepository(Tenant).count(),
      AppDataSource.getRepository(Tenant).count({ where: { status: 'ACTIVE' as never } }),
      AppDataSource.getRepository(Tenant).count({ where: { status: 'TRIAL' as never } }),
      AppDataSource.getRepository(Company).count(),
      AppDataSource.getRepository(User).count(),
      AppDataSource.getRepository(Document).count({
        where: { createdAt: MoreThan(startOfMonth()) },
      }),
      AppDataSource.getRepository(Document).count({
        where: { status: Not(DocumentStatus.UPLOADED) },
      }),
      AppDataSource.getRepository(Transaction).count({
        where: { status: TransactionStatus.APPROVED, reviewedAt: MoreThan(startOfMonth()) },
      }),
      AppDataSource.getRepository(Tenant).find({ order: { createdAt: 'DESC' }, take: 8 }),
      AppDataSource.getRepository(AuditLog).find({
        order: { createdAt: 'DESC' },
        take: 25,
      }),
    ]);

    const actorIds = Array.from(
      new Set(activityRows.map((r) => r.actorId).filter(Boolean) as string[]),
    );
    const actors = actorIds.length
      ? await AppDataSource.getRepository(User).find({ where: { id: In(actorIds) } })
      : [];
    const actorMap = new Map(actors.map((u) => [u.id, u]));

    // Last 14d document activity
    const since = new Date();
    since.setDate(since.getDate() - 13);
    const docs = await AppDataSource.getRepository(Document).find({
      where: { createdAt: MoreThan(since) },
      select: { createdAt: true },
    });
    const activityMap = new Map<string, number>();
    for (let i = 0; i < 14; i++) {
      const d = new Date(since);
      d.setDate(d.getDate() + i);
      activityMap.set(d.toISOString().slice(0, 10), 0);
    }
    for (const d of docs) {
      const key = d.createdAt.toISOString().slice(0, 10);
      activityMap.set(key, (activityMap.get(key) ?? 0) + 1);
    }

    const activityFeed = activityRows.map((r) => {
      const actor = r.actorId ? actorMap.get(r.actorId) : undefined;
      const summary = `${r.action} ${r.entity}${r.entityId ? ` #${r.entityId.slice(0, 8)}` : ''}`;
      return {
        id: r.id,
        action: r.action,
        entity: r.entity,
        entityId: r.entityId ?? null,
        actorName: actor?.name ?? null,
        tenantId: r.tenantId ?? null,
        createdAt: r.createdAt.toISOString(),
        summary,
      };
    });

    ok(res, {
      totalTenants,
      activeTenants,
      trialTenants,
      totalCompanies,
      totalUsers,
      documentsProcessedThisMonth: monthlyDocs,
      invoicesProcessed: monthlyDocs,
      aiExtractionCount: aiExtractions,
      txnsApprovedThisMonth: monthlyApproved,
      activityFeed,
      recentTenants: recent.map((t) => ({
        id: t.id,
        name: t.name,
        slug: t.slug,
        plan: t.plan,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
      })),
      tenantActivity: Array.from(activityMap.entries()).map(([date, documents]) => ({
        date,
        documents,
      })),
    });
  }),
);

router.get(
  '/firm',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.user!.role !== UserRole.FIRM_ADMIN) throw new ForbiddenError();
    const tenantId = req.user!.tenantId!;
    const companyRepo = AppDataSource.getRepository(Company);
    const docRepo = AppDataSource.getRepository(Document);
    const txnRepo = AppDataSource.getRepository(Transaction);
    const assignRepo = AppDataSource.getRepository(Assignment);

    const [
      companyCount,
      accountants,
      pending,
      monthDocs,
      monthApproved,
      monthRejected,
      recent,
      companyRows,
      tenantDocs,
      tenantTxns,
    ] = await Promise.all([
      companyRepo.count({ where: { tenantId } }),
      AppDataSource.getRepository(User).count({
        where: { tenantId, role: UserRole.ACCOUNTANT },
      }),
      docRepo.count({
        where: {
          tenantId,
          status: In([
            DocumentStatus.UPLOADED,
            DocumentStatus.EXTRACTED,
            DocumentStatus.UNDER_REVIEW,
          ]),
        },
      }),
      docRepo.count({ where: { tenantId, createdAt: MoreThan(startOfMonth()) } }),
      txnRepo.count({
        where: { tenantId, status: TransactionStatus.APPROVED, reviewedAt: MoreThan(startOfMonth()) },
      }),
      txnRepo.count({
        where: { tenantId, status: TransactionStatus.REJECTED, reviewedAt: MoreThan(startOfMonth()) },
      }),
      docRepo.find({
        where: { tenantId },
        order: { createdAt: 'DESC' },
        take: 10,
        relations: { company: true },
      }),
      companyRepo.find({ where: { tenantId }, order: { name: 'ASC' } }),
      docRepo.find({
        where: {
          tenantId,
          status: In([
            DocumentStatus.UPLOADED,
            DocumentStatus.EXTRACTED,
            DocumentStatus.UNDER_REVIEW,
          ]),
        },
        relations: { company: true },
        order: { createdAt: 'DESC' },
        take: 500,
      }),
      txnRepo.find({
        where: { tenantId, createdAt: MoreThan(startOfMonth()) },
        select: {
          id: true,
          status: true,
          vendor: true,
          aiConfidence: true,
          reviewedAt: true,
          createdAt: true,
          companyId: true,
        },
      }),
    ]);

    const assignments = await assignRepo.find({
      where: { tenantId },
      relations: { accountant: true, company: true },
    });
    const accountantsByCompany = new Map<string, string>();
    for (const a of assignments) {
      if (a.isPrimary && a.company) accountantsByCompany.set(a.companyId, a.accountant?.name ?? '—');
      else if (!accountantsByCompany.has(a.companyId) && a.accountant) {
        accountantsByCompany.set(a.companyId, a.accountant.name);
      }
    }
    const assignedCompanyIds = new Set(assignments.map((a) => a.companyId));

    const companyHealth = await Promise.all(
      companyRows.map(async (c) => {
        const pendingDocs = await docRepo.count({
          where: {
            companyId: c.id,
            status: In([
              DocumentStatus.UPLOADED,
              DocumentStatus.EXTRACTED,
              DocumentStatus.UNDER_REVIEW,
            ]),
          },
        });
        const highRisk = await docRepo.count({
          where: {
            companyId: c.id,
            confidenceScore: Between(0, 0.69),
            status: Not(DocumentStatus.APPROVED),
          },
        });
        const lastDoc = await docRepo.findOne({
          where: { companyId: c.id },
          order: { createdAt: 'DESC' },
        });
        const hasAccountant = assignedCompanyIds.has(c.id);
        let health: 'HEALTHY' | 'ATTENTION' | 'AT_RISK' = 'HEALTHY';
        if (!hasAccountant || pendingDocs > 8 || highRisk > 3) health = 'AT_RISK';
        else if (pendingDocs > 3 || highRisk > 0) health = 'ATTENTION';
        return {
          companyId: c.id,
          companyName: c.name,
          status: c.status,
          pendingDocs,
          highRisk,
          lastUploadAt: lastDoc?.createdAt.toISOString() ?? null,
          primaryAccountant: accountantsByCompany.get(c.id) ?? null,
          health,
        };
      }),
    );

    const escalations: Array<{
      documentId: string;
      documentName: string;
      companyId: string;
      companyName: string;
      reason: string;
      confidenceScore: number;
      createdAt: string;
    }> = [];

    for (const d of tenantDocs) {
      if (!assignedCompanyIds.has(d.companyId)) {
        escalations.push({
          documentId: d.id,
          documentName: d.originalName,
          companyId: d.companyId,
          companyName: d.company?.name ?? '—',
          reason: 'No accountant assigned',
          confidenceScore: d.confidenceScore,
          createdAt: d.createdAt.toISOString(),
        });
        continue;
      }
      if (d.confidenceScore < 0.7) {
        escalations.push({
          documentId: d.id,
          documentName: d.originalName,
          companyId: d.companyId,
          companyName: d.company?.name ?? '—',
          reason: 'Low AI confidence',
          confidenceScore: d.confidenceScore,
          createdAt: d.createdAt.toISOString(),
        });
      }
    }

    const monthReviewed = tenantTxns.filter((t) => t.reviewedAt);
    const approvedNoEdit = monthReviewed.filter(
      (t) => t.status === TransactionStatus.APPROVED && (t.aiConfidence ?? 0) >= 0.85,
    );
    const aiAccuracyPercent =
      monthReviewed.length > 0
        ? Math.round((approvedNoEdit.length / monthReviewed.length) * 100)
        : 0;
    const lowConfidenceDocs = tenantDocs.filter((d) => d.confidenceScore < 0.7).length;
    const autoApproveCandidates = tenantTxns.filter(
      (t) =>
        (t.aiConfidence ?? 0) >= 0.92 &&
        t.status !== TransactionStatus.APPROVED &&
        t.status !== TransactionStatus.REJECTED,
    ).length;

    const vendorAnomalyCounts = new Map<string, number>();
    for (const d of tenantDocs) {
      for (const a of d.anomalies ?? []) {
        const vendor =
          (a as { vendor?: string }).vendor ??
          (d.extractedData as { vendor?: string } | null)?.vendor ??
          'Unknown';
        vendorAnomalyCounts.set(vendor, (vendorAnomalyCounts.get(vendor) ?? 0) + 1);
      }
    }
    let topAnomalyVendor: string | null = null;
    let topCount = 0;
    for (const [v, n] of vendorAnomalyCounts) {
      if (n > topCount) {
        topCount = n;
        topAnomalyVendor = v;
      }
    }

    const accountantUsers = await AppDataSource.getRepository(User).find({
      where: { tenantId, role: UserRole.ACCOUNTANT },
    });
    const workload = await Promise.all(
      accountantUsers.map(async (a) => {
        const assigned = await assignRepo.count({ where: { accountantId: a.id } });
        const companyIds = (
          await assignRepo.find({ where: { accountantId: a.id }, select: { companyId: true } })
        ).map((x) => x.companyId);
        const pendingTxns =
          companyIds.length === 0
            ? 0
            : await txnRepo.count({
                where: {
                  tenantId,
                  companyId: In(companyIds),
                  status: In([TransactionStatus.PENDING, TransactionStatus.UNDER_REVIEW]),
                },
              });
        return { accountantId: a.id, name: a.name, assignedCount: assigned, pending: pendingTxns };
      }),
    );

    const teamPerformance = await Promise.all(
      accountantUsers.map(async (a) => {
        const assignedCompanies = await assignRepo.count({ where: { accountantId: a.id } });
        const companyIds = (
          await assignRepo.find({ where: { accountantId: a.id }, select: { companyId: true } })
        ).map((x) => x.companyId);
        const pending =
          companyIds.length === 0
            ? 0
            : await txnRepo.count({
                where: {
                  tenantId,
                  companyId: In(companyIds),
                  status: In([TransactionStatus.PENDING, TransactionStatus.UNDER_REVIEW]),
                },
              });
        const reviewed = await txnRepo.find({
          where: { tenantId, reviewerId: a.id, reviewedAt: Not(IsNull()) },
          order: { reviewedAt: 'DESC' },
          take: 40,
        });
        let avgReviewHours: number | null = null;
        if (reviewed.length > 0) {
          const hours = reviewed
            .filter((t) => t.reviewedAt)
            .map((t) => (t.reviewedAt!.getTime() - t.createdAt.getTime()) / 3_600_000);
          if (hours.length) {
            avgReviewHours = Math.round((hours.reduce((s, h) => s + h, 0) / hours.length) * 10) / 10;
          }
        }
        return {
          accountantId: a.id,
          name: a.name,
          assignedCompanies,
          pending,
          avgReviewHours,
        };
      }),
    );

    ok(res, {
      totalCompanies: companyCount,
      totalAccountants: accountants,
      documentsThisMonth: monthDocs,
      pendingReview: pending,
      approvedThisMonth: monthApproved,
      rejectedThisMonth: monthRejected,
      recentDocuments: recent.map((d) => ({
        id: d.id,
        companyName: d.company?.name ?? '',
        type: d.type,
        originalName: d.originalName,
        status: d.status,
        confidenceScore: d.confidenceScore,
        createdAt: d.createdAt.toISOString(),
      })),
      accountantWorkload: workload,
      aiMetrics: {
        aiAccuracyPercent,
        lowConfidenceDocs,
        autoApproveCandidates,
        topAnomalyVendor: topCount > 0 ? topAnomalyVendor : null,
      },
      companyHealth,
      escalations: escalations.slice(0, 50),
      teamPerformance,
    });
  }),
);

router.get(
  '/company',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    if (
      user.role !== UserRole.COMPANY_ADMIN &&
      user.role !== UserRole.COMPANY_USER
    )
      throw new ForbiddenError();
    const companyId = user.companyId!;
    const docRepo = AppDataSource.getRepository(Document);
    const txnRepo = AppDataSource.getRepository(Transaction);

    const monthStart = startOfMonth();
    const clarRepo = AppDataSource.getRepository(DocumentClarification);
    const [pending, approved, under, needsInfo, recent, monthTxns, monthDocs, lowConfDocs] =
      await Promise.all([
      docRepo.count({
        where: { companyId, status: In([DocumentStatus.UPLOADED, DocumentStatus.EXTRACTED]) },
      }),
      docRepo.count({ where: { companyId, status: DocumentStatus.APPROVED } }),
      docRepo.count({ where: { companyId, status: DocumentStatus.UNDER_REVIEW } }),
      txnRepo.count({ where: { companyId, status: TransactionStatus.NEEDS_INFO } }),
      docRepo.find({ where: { companyId }, order: { createdAt: 'DESC' }, take: 8 }),
      txnRepo.find({
        where: { companyId, createdAt: MoreThan(monthStart) },
      }),
      docRepo.count({ where: { companyId, createdAt: MoreThan(monthStart) } }),
      docRepo.count({
        where: {
          companyId,
          confidenceScore: Between(0, 0.69),
          status: Not(In([DocumentStatus.APPROVED, DocumentStatus.REJECTED])),
        },
      }),
    ]);

    const openClarificationsCount = await clarRepo
      .createQueryBuilder('c')
      .innerJoin('documents', 'd', 'd.id = c."documentId"')
      .where('d."companyId" = :companyId', { companyId })
      .andWhere('c.status IN (:...statuses)', { statuses: ['OPEN', 'REPLIED'] })
      .getCount();

    const approvedMonthTxns = monthTxns.filter((t) => t.status === TransactionStatus.APPROVED);
    const monthSpend = approvedMonthTxns.reduce((s, t) => s + Number(t.totalAmount ?? 0), 0);
    const confScores = recent
      .map((d) => d.confidenceScore)
      .filter((c) => c > 0);
    const aiAccuracyPercent =
      confScores.length > 0
        ? Math.round((confScores.reduce((a, b) => a + b, 0) / confScores.length) * 100)
        : 0;

    const headIds = Array.from(new Set(monthTxns.map((t) => t.paymentHeadId).filter(Boolean))) as string[];
    const heads = headIds.length
      ? await AppDataSource.getRepository(PaymentHead).find({ where: { id: In(headIds) } })
      : [];
    const headMap = new Map(heads.map((h) => [h.id, h.name]));
    const byHead = new Map<string, number>();
    for (const t of approvedMonthTxns) {
      const name = (t.paymentHeadId && headMap.get(t.paymentHeadId)) ?? 'Uncategorized';
      byHead.set(name, (byHead.get(name) ?? 0) + Number(t.totalAmount ?? 0));
    }

    const invoiceNumbers = monthTxns
      .map((t) => t.invoiceNumber?.trim().toLowerCase())
      .filter(Boolean) as string[];
    const duplicateSuspects = invoiceNumbers.length - new Set(invoiceNumbers).size;

    const aiInsights: Array<{
      id: string;
      kind: string;
      title: string;
      message: string;
      severity: 'info' | 'warning' | 'success';
    }> = [];

    if (byHead.size > 0) {
      const top = [...byHead.entries()].sort((a, b) => b[1] - a[1])[0]!;
      aiInsights.push({
        id: 'top-category',
        kind: 'SPEND',
        title: 'AI spend summary',
        message: `Top expense category this month is "${top[0]}" at ₹${Math.round(top[1]).toLocaleString('en-IN')}.`,
        severity: 'info',
      });
    }

    if (lowConfDocs > 0) {
      aiInsights.push({
        id: 'low-confidence',
        kind: 'RISK',
        title: 'Low extraction confidence',
        message: `${lowConfDocs} document${lowConfDocs === 1 ? '' : 's'} need accountant review — fields may need correction.`,
        severity: 'warning',
      });
    }

    if (duplicateSuspects > 0) {
      aiInsights.push({
        id: 'duplicates',
        kind: 'RISK',
        title: 'Possible duplicate invoices',
        message: `${duplicateSuspects} invoice number${duplicateSuspects === 1 ? '' : 's'} appear more than once this month.`,
        severity: 'warning',
      });
    }

    if (needsInfo > 0) {
      aiInsights.push({
        id: 'needs-info',
        kind: 'ACTION',
        title: 'Accountant requested information',
        message: `${needsInfo} transaction${needsInfo === 1 ? '' : 's'} need your response — check documents or comments.`,
        severity: 'warning',
      });
    }

    if (openClarificationsCount > 0) {
      aiInsights.push({
        id: 'clarifications',
        kind: 'ACTION',
        title: 'Clarifications pending',
        message: `${openClarificationsCount} structured request${openClarificationsCount === 1 ? '' : 's'} from your accountant need a reply.`,
        severity: 'warning',
      });
    }

    const vendorTotals = new Map<string, number>();
    for (const t of approvedMonthTxns) {
      const v = t.vendor?.trim() || 'Unknown';
      vendorTotals.set(v, (vendorTotals.get(v) ?? 0) + Number(t.totalAmount ?? 0));
    }
    if (vendorTotals.size > 0) {
      const topVendor = [...vendorTotals.entries()].sort((a, b) => b[1] - a[1])[0]!;
      aiInsights.push({
        id: 'vendor-intel',
        kind: 'VENDOR',
        title: 'Vendor intelligence',
        message: `Top vendor this month: ${topVendor[0]} · ₹${Math.round(topVendor[1]).toLocaleString('en-IN')} total spend.`,
        severity: 'info',
      });
    }

    const prevMonthStart = new Date(monthStart);
    prevMonthStart.setMonth(prevMonthStart.getMonth() - 1);
    const prevTxns = await txnRepo.find({
      where: { companyId, createdAt: Between(prevMonthStart, monthStart) },
    });
    const prevSpend = prevTxns.reduce((s, t) => s + Number(t.totalAmount ?? 0), 0);
    const curSpend = monthTxns.reduce((s, t) => s + Number(t.totalAmount ?? 0), 0);
    if (prevSpend > 0 && curSpend > prevSpend * 1.15) {
      const pct = Math.round(((curSpend - prevSpend) / prevSpend) * 100);
      aiInsights.push({
        id: 'spend-spike',
        kind: 'SPEND',
        title: 'AI detected spend spike',
        message: `Monthly spend is up ${pct}% vs last month. Review large invoices in Transactions.`,
        severity: 'warning',
      });
    }

    aiInsights.push({
      id: 'monthly-summary',
      kind: 'ACCURACY',
      title: 'AI monthly summary',
      message: `This month: ${monthDocs} document${monthDocs === 1 ? '' : 's'} uploaded · ${aiAccuracyPercent}% average extraction confidence · ${approvedMonthTxns.length} approved.`,
      severity: 'success',
    });

    const trend: Array<{ month: string; amount: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      const txns = await txnRepo.find({
        where: { companyId, createdAt: Between(start, end) },
      });
      const total = txns.reduce((s, t) => s + Number(t.totalAmount ?? 0), 0);
      trend.push({ month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, amount: total });
    }

    ok(res, {
      pendingDocuments: pending,
      approvedDocuments: approved,
      underReview: under,
      needsInfoCount: needsInfo,
      monthlySpend: monthSpend,
      monthlySpendByHead: Array.from(byHead.entries()).map(([head, amount]) => ({ head, amount })),
      spendTrend: trend,
      invoicesProcessedThisMonth: monthDocs,
      aiAccuracyPercent,
      lowConfidenceCount: lowConfDocs,
      openClarifications: openClarificationsCount,
      aiInsights,
      recentDocuments: recent.map((d) => ({
        id: d.id,
        type: d.type,
        originalName: d.originalName,
        status: d.status,
        confidenceScore: d.confidenceScore,
        createdAt: d.createdAt.toISOString(),
      })),
    });
  }),
);

router.get(
  '/accountant',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    if (user.role !== UserRole.ACCOUNTANT && user.role !== UserRole.FIRM_ADMIN)
      throw new ForbiddenError();
    const tenantId = user.tenantId!;
    const filterCompanyId = req.query.companyId as string | undefined;

    const assignments =
      user.role === UserRole.ACCOUNTANT
        ? await AppDataSource.getRepository(Assignment).find({ where: { accountantId: user.sub } })
        : [];
    let companyIds = assignments.map((a) => a.companyId);
    if (user.role === UserRole.ACCOUNTANT && filterCompanyId) {
      if (!companyIds.includes(filterCompanyId)) throw new ForbiddenError();
      companyIds = [filterCompanyId];
    }

    const txnRepo = AppDataSource.getRepository(Transaction);
    const docRepo = AppDataSource.getRepository(Document);

    const whereQueue =
      user.role === UserRole.ACCOUNTANT
        ? {
            tenantId,
            companyId: In(
              companyIds.length ? companyIds : ['00000000-0000-0000-0000-000000000000'],
            ),
          }
        : filterCompanyId
          ? { tenantId, companyId: filterCompanyId }
          : { tenantId };

    const pendingStatuses = In([TransactionStatus.PENDING, TransactionStatus.UNDER_REVIEW]);

    const [queue, pendingCount, reviewedToday, reviewedWeek, approvedToday, rejectedToday, approvals] =
      await Promise.all([
        txnRepo.find({
          where: { ...whereQueue, status: pendingStatuses },
          order: { aiConfidence: 'ASC', createdAt: 'DESC' },
          take: 20,
          relations: { company: true },
        }),
        txnRepo.count({ where: { ...whereQueue, status: pendingStatuses } }),
        txnRepo.count({
          where: { tenantId, reviewerId: user.sub, reviewedAt: MoreThan(startOfDay()) },
        }),
        txnRepo.count({
          where: { tenantId, reviewerId: user.sub, reviewedAt: MoreThan(startOfWeek()) },
        }),
        txnRepo.count({
          where: {
            ...whereQueue,
            status: TransactionStatus.APPROVED,
            reviewedAt: MoreThan(startOfDay()),
          },
        }),
        txnRepo.count({
          where: {
            ...whereQueue,
            status: TransactionStatus.REJECTED,
            reviewedAt: MoreThan(startOfDay()),
          },
        }),
        txnRepo.find({
          where: { tenantId, reviewerId: user.sub, status: TransactionStatus.APPROVED },
          order: { reviewedAt: 'DESC' },
          take: 5,
          relations: { company: true },
        }),
      ]);

    const avgConf =
      queue.length > 0 ? queue.reduce((s, t) => s + t.aiConfidence, 0) / queue.length : 0;
    const highAnomaly = queue.filter((t) => (t.anomalies?.length ?? 0) > 0).length;

    const companies =
      user.role === UserRole.ACCOUNTANT && companyIds.length
        ? await AppDataSource.getRepository(Company).find({
            where: { id: In(companyIds) },
            order: { name: 'ASC' },
          })
        : [];

    const companySummaries = await Promise.all(
      companies.map(async (c) => {
        const pending = await txnRepo.count({
          where: {
            companyId: c.id,
            status: pendingStatuses,
          },
        });
        const pendingTxns = await txnRepo.find({
          where: { companyId: c.id, status: pendingStatuses },
          take: 50,
        });
        const avg =
          pendingTxns.length > 0
            ? pendingTxns.reduce((s, t) => s + t.aiConfidence, 0) / pendingTxns.length
            : 0;
        const highRisk = pendingTxns.filter((t) => (t.anomalies?.length ?? 0) > 0).length;
        const lastDoc = await docRepo.findOne({
          where: { companyId: c.id },
          order: { createdAt: 'DESC' },
        });
        return {
          id: c.id,
          name: c.name,
          pendingReview: pending,
          highAnomalyCount: highRisk,
          avgConfidence: Number(avg.toFixed(3)),
          lastUploadAt: lastDoc?.createdAt.toISOString() ?? null,
        };
      }),
    );

    ok(res, {
      assignedCompanies: user.role === UserRole.ACCOUNTANT ? companyIds.length : 0,
      pendingReview: pendingCount,
      reviewedToday,
      reviewedThisWeek: reviewedWeek,
      approvedToday,
      rejectedToday,
      highAnomalyCount: highAnomaly,
      averageConfidence: Number(avgConf.toFixed(3)),
      companies: companySummaries,
      queue: queue.map((t) => ({
        id: t.id,
        documentId: t.documentId,
        companyId: t.companyId,
        companyName: t.company?.name ?? '',
        vendor: t.vendor ?? null,
        totalAmount: String(t.totalAmount),
        aiConfidence: t.aiConfidence,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
        anomalyCount: t.anomalies?.length ?? 0,
      })),
      recentApprovals: approvals.map((t) => ({
        id: t.id,
        documentId: t.documentId,
        companyName: t.company?.name ?? '',
        vendor: t.vendor ?? null,
        totalAmount: String(t.totalAmount),
        reviewedAt: t.reviewedAt?.toISOString() ?? null,
      })),
    });
  }),
);

export default router;
