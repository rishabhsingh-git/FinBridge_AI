import { Router } from 'express';
import { z } from 'zod';
import { AppDataSource, Assignment, Company, User, UserRole } from '@fin-bridge/db';
import type { CompanyDto } from '@fin-bridge/types';
import { In } from 'typeorm';
import { assertCompanyAccess } from '../../core/company-access';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { ForbiddenError, NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';
import { AuditAction } from '@fin-bridge/db';
import * as bcrypt from 'bcryptjs';
import { ConflictError } from '../../core/errors';
import { UserStatus } from '@fin-bridge/db';
import {
  deleteCompanyPermanently,
  loadAccountantsByCompanyIds,
} from './companies.service';

const router: Router = Router();

function toDto(
  c: Company,
  accountants?: Array<{ user: User; isPrimary: boolean }>,
): CompanyDto {
  return {
    id: c.id,
    tenantId: c.tenantId,
    name: c.name,
    legalName: c.legalName ?? null,
    gstin: c.gstin ?? null,
    pan: c.pan ?? null,
    industry: c.industry ?? null,
    address: c.address ?? null,
    defaultCurrency: c.defaultCurrency,
    status: c.status,
    createdAt: c.createdAt.toISOString(),
    assignedAccountants: (accountants ?? []).map(({ user, isPrimary }) => ({
      id: user.id,
      name: user.name,
      isPrimary,
    })),
  };
}

async function companyWithAccountants(
  company: Company,
  tenantId: string,
): Promise<CompanyDto> {
  const map = await loadAccountantsByCompanyIds([company.id], tenantId);
  return toDto(company, map.get(company.id) ?? []);
}

const createSchema = z.object({
  name: z.string().min(2),
  legalName: z.string().optional(),
  gstin: z.string().optional(),
  pan: z.string().optional(),
  industry: z.string().optional(),
  address: z.string().optional(),
  defaultCurrency: z.string().default('INR'),
  admin: z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
  }),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const repo = AppDataSource.getRepository(Company);

    let companies: Company[];
    if (user.role === UserRole.PLATFORM_ADMIN) {
      companies = await repo.find({ order: { name: 'ASC' } });
    } else if (user.role === UserRole.FIRM_ADMIN) {
      companies = await repo.find({ where: { tenantId: user.tenantId! }, order: { name: 'ASC' } });
    } else if (user.role === UserRole.ACCOUNTANT) {
      const assignments = await AppDataSource.getRepository(Assignment).find({
        where: { accountantId: user.sub },
      });
      const ids = assignments.map((a) => a.companyId);
      companies = ids.length
        ? await repo.find({ where: { id: In(ids) }, order: { name: 'ASC' } })
        : [];
    } else if (user.companyId) {
      companies = await repo.find({ where: { id: user.companyId } });
    } else {
      companies = [];
    }
    const companyIds = companies.map((c) => c.id);
    const tenantId =
      user.role === UserRole.FIRM_ADMIN || user.role === UserRole.ACCOUNTANT
        ? user.tenantId!
        : undefined;
    const accountantMap = await loadAccountantsByCompanyIds(companyIds, tenantId);
    ok(
      res,
      companies.map((c) => toDto(c, accountantMap.get(c.id) ?? [])),
    );
  }),
);

router.post(
  '/',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = createSchema.parse(req.body);
    const { admin, ...companyFields } = body;
    const tenantId = req.user!.tenantId!;

    const c = await AppDataSource.transaction(async (manager) => {
      const companyRepo = manager.getRepository(Company);
      const userRepo = manager.getRepository(User);
      const email = admin.email.toLowerCase().trim();

      const existing = await userRepo.findOne({ where: { email } });
      if (existing) throw new ConflictError('Email already in use');

      const company = await companyRepo.save(
        companyRepo.create({ ...companyFields, tenantId }),
      );

      const passwordHash = await bcrypt.hash(admin.password, 10);
      await userRepo.save(
        userRepo.create({
          email,
          passwordHash,
          name: admin.name,
          role: UserRole.COMPANY_ADMIN,
          status: UserStatus.ACTIVE,
          tenantId,
          companyId: company.id,
        }),
      );

      return company;
    });

    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.CREATE,
      entity: 'Company',
      entityId: c.id,
      metadata: { companyAdminEmail: admin.email },
    });
    created(res, toDto(c));
  }),
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const repo = AppDataSource.getRepository(Company);
    const company = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!company) throw new NotFoundError('Company not found');

    const user = req.user!;
    if (user.role !== UserRole.PLATFORM_ADMIN && company.tenantId !== user.tenantId) {
      throw new ForbiddenError();
    }
    if (user.role === UserRole.ACCOUNTANT) {
      await assertCompanyAccess(company.id, user);
    } else if (
      user.role === UserRole.COMPANY_ADMIN ||
      user.role === UserRole.COMPANY_USER
    ) {
      if (company.id !== user.companyId) throw new ForbiddenError();
    }

    const accountants = await loadAccountantsByCompanyIds(
      [company.id],
      company.tenantId,
    );
    ok(res, toDto(company, accountants.get(company.id) ?? []));
  }),
);

const assignSchema = z.object({
  accountantId: z.string().uuid(),
  isPrimary: z.boolean().optional(),
});

router.post(
  '/:id/assign',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = assignSchema.parse(req.body);
    const companyId = routeParam(req.params.id);
    const assignRepo = AppDataSource.getRepository(Assignment);
    const existing = await assignRepo.findOne({
      where: { accountantId: body.accountantId, companyId },
    });
    if (existing) {
      ok(res, { id: existing.id, status: 'already_assigned' });
      return;
    }
    const a = await assignRepo.save(
      assignRepo.create({
        accountantId: body.accountantId,
        companyId,
        tenantId: req.user!.tenantId!,
        isPrimary: body.isPrimary ?? false,
      }),
    );
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.CREATE,
      entity: 'Assignment',
      entityId: a.id,
      metadata: { companyId, accountantId: body.accountantId },
    });
    const company = await AppDataSource.getRepository(Company).findOne({
      where: { id: companyId },
    });
    if (!company) throw new NotFoundError('Company not found');
    created(res, await companyWithAccountants(company, req.user!.tenantId!));
  }),
);

router.delete(
  '/:id/assign/:accountantId',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const companyId = routeParam(req.params.id);
    const accountantId = routeParam(req.params.accountantId);
    const assignRepo = AppDataSource.getRepository(Assignment);
    const company = await AppDataSource.getRepository(Company).findOne({ where: { id: companyId } });
    if (!company) throw new NotFoundError('Company not found');
    if (company.tenantId !== req.user!.tenantId) throw new ForbiddenError();
    await assignRepo.delete({ companyId, accountantId });
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.DELETE,
      entity: 'Assignment',
      entityId: `${companyId}:${accountantId}`,
      metadata: { companyId, accountantId },
    });
    ok(res, { unassigned: true });
  }),
);

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  legalName: z.string().optional().nullable(),
  gstin: z.string().optional().nullable(),
  pan: z.string().optional().nullable(),
  industry: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  defaultCurrency: z.string().optional(),
  status: z.enum(['ACTIVE', 'ONBOARDING', 'ARCHIVED']).optional(),
});

router.patch(
  '/:id',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const repo = AppDataSource.getRepository(Company);
    const company = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!company) throw new NotFoundError('Company not found');
    if (company.tenantId !== req.user!.tenantId) throw new ForbiddenError();

    Object.assign(company, {
      name: body.name ?? company.name,
      legalName: body.legalName ?? company.legalName,
      gstin: body.gstin ?? company.gstin,
      pan: body.pan ?? company.pan,
      industry: body.industry ?? company.industry,
      address: body.address ?? company.address,
      defaultCurrency: body.defaultCurrency ?? company.defaultCurrency,
      status: body.status ?? company.status,
    });
    await repo.save(company);
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.UPDATE,
      entity: 'Company',
      entityId: company.id,
      metadata: body,
    });
    ok(res, await companyWithAccountants(company, req.user!.tenantId!));
  }),
);

router.delete(
  '/:id',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const companyId = routeParam(req.params.id);
    const tenantId = req.user!.tenantId!;
    await deleteCompanyPermanently(companyId, tenantId);
    await audit({
      actorId: req.user!.sub,
      tenantId,
      action: AuditAction.DELETE,
      entity: 'Company',
      entityId: companyId,
    });
    ok(res, { deleted: true });
  }),
);

export default router;
