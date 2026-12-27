import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, ok } from '../../core/http';
import { requireAuth } from '../../core/middleware/auth';
import { AuditAction } from '@fin-bridge/db';
import { audit } from '../../core/audit';
import { authService } from './auth.service';

const router: Router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const refreshSchema = z.object({ refreshToken: z.string() });

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const result = await authService.login(body, {
      ip: req.ip,
      ua: req.headers['user-agent'],
    });
    await audit({
      tenantId: result.user.tenantId,
      actorId: result.user.id,
      action: AuditAction.LOGIN,
      entity: 'User',
      entityId: result.user.id,
      ipAddress: req.ip,
    });
    ok(res, result);
  }),
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const body = refreshSchema.parse(req.body);
    const result = await authService.refresh(body.refreshToken, {
      ip: req.ip,
      ua: req.headers['user-agent'],
    });
    ok(res, result);
  }),
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const body = refreshSchema.parse(req.body);
    await authService.logout(body.refreshToken);
    ok(res, { success: true });
  }),
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const me = await authService.getMe(req.user!.sub);
    ok(res, me);
  }),
);

export default router;
