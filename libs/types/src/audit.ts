export type AuditAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'LOGIN'
  | 'LOGOUT'
  | 'UPLOAD'
  | 'EXTRACT'
  | 'APPROVE'
  | 'REJECT'
  | 'PUBLISH'
  | 'SUBSCRIBE'
  | 'CANCEL'
  | 'PROVISION';

export interface AuditLogDto {
  id: string;
  tenantId: string | null;
  actorId: string | null;
  actorName?: string | null;
  actorEmail?: string | null;
  action: AuditAction;
  entity: string;
  entityId?: string | null;
  metadata: Record<string, unknown>;
  ipAddress?: string | null;
  createdAt: string;
}

export interface AuditLogListQuery {
  entity?: string;
  entityId?: string;
  action?: AuditAction;
  actorId?: string;
  limit?: number;
}
