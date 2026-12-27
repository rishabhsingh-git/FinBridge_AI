import { Router } from 'express';
import { z } from 'zod';
import {
  AppDataSource,
  Assignment,
  AuditAction,
  User,
  UserRole,
  UserStatus,
} from '@fin-bridge/db';
import { authService } from '../auth/auth.service';
import { asyncHandler, created, ok, routeParam } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';
import { ForbiddenError, NotFoundError } from '../../core/errors';
import { audit } from '../../core/audit';

const router: Router = Router();

function toDto(u: User): {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  tenantId: string | null;
  companyId: string | null;
  createdAt: string;
  lastLoginAt: string | null;
} {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    status: u.status,
    tenantId: u.tenantId ?? null,
    companyId: u.companyId ?? null,
    createdAt: u.createdAt.toISOString(),
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
  };
}

router.get(
  '/',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN, UserRole.FIRM_ADMIN, UserRole.COMPANY_ADMIN),
  asyncHandler(async (req, res) => {
    const user = req.user!;
    const repo = AppDataSource.getRepository(User);
    const role = (req.query.role as UserRole | undefined) ?? undefined;
    const where: Record<string, unknown> = {};
    if (user.role === UserRole.FIRM_ADMIN) where.tenantId = user.tenantId;
    if (user.role === UserRole.COMPANY_ADMIN) where.companyId = user.companyId;
    if (role) where.role = role;
    const users = await repo.find({ where, order: { name: 'ASC' } });
    ok(res, users.map(toDto));
  }),
);

const inviteSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2),
  password: z.string().min(6),
  role: z.enum([
    'PLATFORM_ADMIN',
    'FIRM_ADMIN',
    'ACCOUNTANT',
    'COMPANY_ADMIN',
    'COMPANY_USER',
  ]),
  companyId: z.string().uuid().optional(),
});

router.post(
  '/',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN, UserRole.FIRM_ADMIN, UserRole.COMPANY_ADMIN),
  asyncHandler(async (req, res) => {
    const body = inviteSchema.parse(req.body);
    const actor = req.user!;

    if (actor.role === UserRole.FIRM_ADMIN) {
      if (!['ACCOUNTANT', 'COMPANY_ADMIN', 'COMPANY_USER'].includes(body.role)) {
        throw new ForbiddenError('Firm admin cannot create that role');
      }
    }
    if (actor.role === UserRole.COMPANY_ADMIN && body.role !== UserRole.COMPANY_USER) {
      throw new ForbiddenError('Company admins can only create company users');
    }

    const tenantId = actor.role === UserRole.PLATFORM_ADMIN ? null : actor.tenantId;
    const companyId =
      actor.role === UserRole.COMPANY_ADMIN ? actor.companyId : body.companyId ?? null;

    const newUser = await authService.register({
      email: body.email,
      password: body.password,
      name: body.name,
      role: body.role as UserRole,
      tenantId,
      companyId,
    });
    created(res, newUser);
  }),
);

const updateSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INVITED']).optional(),
  name: z.string().min(2).optional(),
});

router.patch(
  '/:id',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN, UserRole.FIRM_ADMIN, UserRole.COMPANY_ADMIN),
  asyncHandler(async (req, res) => {
    const body = updateSchema.parse(req.body);
    const repo = AppDataSource.getRepository(User);
    const target = await repo.findOne({ where: { id: routeParam(req.params.id) } });
    if (!target) throw new NotFoundError('User not found');
    const actor = req.user!;

    if (actor.role === UserRole.FIRM_ADMIN) {
      if (target.tenantId !== actor.tenantId) throw new ForbiddenError();
      if (target.role === UserRole.PLATFORM_ADMIN) throw new ForbiddenError();
    }
    if (actor.role === UserRole.COMPANY_ADMIN) {
      if (target.companyId !== actor.companyId) throw new ForbiddenError();
    }
    // Self-suspension guard
    if (target.id === actor.sub && body.status && body.status !== 'ACTIVE') {
      throw new ForbiddenError('You cannot deactivate your own account');
    }

    if (body.status) target.status = body.status as UserStatus;
    if (body.name) target.name = body.name;
    await repo.save(target);

    await audit({
      actorId: actor.sub,
      tenantId: actor.tenantId,
      action: AuditAction.UPDATE,
      entity: 'User',
      entityId: target.id,
      metadata: body,
    });
    ok(res, toDto(target));
  }),
);

const assignCompanySchema = z.object({ companyId: z.string().uuid() });

router.post(
  '/:id/assignments',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const body = assignCompanySchema.parse(req.body);
    const accountantId = routeParam(req.params.id);
    const userRepo = AppDataSource.getRepository(User);
    const target = await userRepo.findOne({ where: { id: accountantId } });
    if (!target) throw new NotFoundError('Accountant not found');
    if (target.tenantId !== req.user!.tenantId) throw new ForbiddenError();
    if (target.role !== UserRole.ACCOUNTANT) {
      throw new ForbiddenError('Only ACCOUNTANT users can be assigned to companies');
    }
    const assignRepo = AppDataSource.getRepository(Assignment);
    const existing = await assignRepo.findOne({
      where: { accountantId, companyId: body.companyId },
    });
    if (existing) {
      ok(res, { id: existing.id, status: 'already_assigned' });
      return;
    }
    const a = await assignRepo.save(
      assignRepo.create({
        accountantId,
        companyId: body.companyId,
        tenantId: req.user!.tenantId!,
        isPrimary: false,
      }),
    );
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.CREATE,
      entity: 'Assignment',
      entityId: a.id,
      metadata: { companyId: body.companyId, accountantId },
    });
    created(res, a);
  }),
);

router.get(
  '/:id/assignments',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN, UserRole.PLATFORM_ADMIN),
  asyncHandler(async (req, res) => {
    const accountantId = routeParam(req.params.id);
    const assignments = await AppDataSource.getRepository(Assignment).find({
      where: { accountantId },
      relations: { company: true },
    });
    ok(
      res,
      assignments
        .filter((a) => a.company)
        .map((a) => ({
          assignmentId: a.id,
          companyId: a.companyId,
          companyName: a.company!.name,
          isPrimary: a.isPrimary,
        })),
    );
  }),
);

router.delete(
  '/:id/assignments/:companyId',
  requireAuth,
  requireRoles(UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const accountantId = routeParam(req.params.id);
    const companyId = routeParam(req.params.companyId);
    await AppDataSource.getRepository(Assignment).delete({ accountantId, companyId });
    await audit({
      actorId: req.user!.sub,
      tenantId: req.user!.tenantId,
      action: AuditAction.DELETE,
      entity: 'Assignment',
      entityId: `${companyId}:${accountantId}`,
    });
    ok(res, { unassigned: true });
  }),
);

export default router;
