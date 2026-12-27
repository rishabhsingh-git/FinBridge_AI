import { AppDataSource, AuditLog } from '@fin-bridge/db';
import { AuditAction } from '@fin-bridge/db';
import { logger } from '../config/logger';

export interface AuditEvent {
  tenantId?: string | null;
  actorId?: string | null;
  action: AuditAction;
  entity: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}

export async function audit(evt: AuditEvent): Promise<void> {
  try {
    const repo = AppDataSource.getRepository(AuditLog);
    await repo.save(
      repo.create({
        tenantId: evt.tenantId ?? null,
        actorId: evt.actorId ?? null,
        action: evt.action,
        entity: evt.entity,
        entityId: evt.entityId,
        metadata: evt.metadata ?? {},
        ipAddress: evt.ipAddress,
      }),
    );
  } catch (err) {
    logger.warn({ err, evt }, 'audit log failed');
  }
}
