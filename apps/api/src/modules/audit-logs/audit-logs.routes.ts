import { Router } from 'express';
import { z } from 'zod';
import { AppDataSource, AuditAction, AuditLog, User, UserRole } from '@fin-bridge/db';
import { FindOptionsWhere, In } from 'typeorm';
import { asyncHandler, ok } from '../../core/http';
import { requireAuth, requireRoles } from '../../core/middleware/auth';

const router: Router = Router();

const querySchema = z.object({
  entity: z.string().optional(),
  entityId: z.string().optional(),
  action: z.nativeEnum(AuditAction).optional(),
  actorId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

router.get(
  '/',
  requireAuth,
  requireRoles(UserRole.PLATFORM_ADMIN, UserRole.FIRM_ADMIN),
  asyncHandler(async (req, res) => {
    const q = querySchema.parse(req.query);
    const repo = AppDataSource.getRepository(AuditLog);
    const where: FindOptionsWhere<AuditLog> = {};

    if (req.user!.role === UserRole.FIRM_ADMIN) {
      where.tenantId = req.user!.tenantId!;
    }
    if (q.entity) where.entity = q.entity;
    if (q.entityId) where.entityId = q.entityId;
    if (q.action) where.action = q.action;
    if (q.actorId) where.actorId = q.actorId;

    const rows = await repo.find({
      where,
      order: { createdAt: 'DESC' },
      take: q.limit,
    });

    const actorIds = Array.from(
      new Set(rows.map((r) => r.actorId).filter(Boolean) as string[]),
    );
    const actors = actorIds.length
      ? await AppDataSource.getRepository(User).find({
          where: { id: In(actorIds) },
        })
      : [];
    const actorMap = new Map(actors.map((u) => [u.id, u]));

    ok(
      res,
      rows.map((r) => {
        const actor = r.actorId ? actorMap.get(r.actorId) : undefined;
        return {
          id: r.id,
          tenantId: r.tenantId ?? null,
          actorId: r.actorId ?? null,
          actorName: actor?.name ?? null,
          actorEmail: actor?.email ?? null,
          action: r.action,
          entity: r.entity,
          entityId: r.entityId ?? null,
          metadata: r.metadata ?? {},
          ipAddress: r.ipAddress ?? null,
          createdAt: r.createdAt.toISOString(),
        };
      }),
    );
  }),
);

export default router;
