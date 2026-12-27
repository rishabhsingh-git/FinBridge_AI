'use client';

import type { AuditLogDto, AuditLogListQuery } from '@fin-bridge/types';
import { apiGet } from './api-client';

export const auditApi = {
  list: (query: AuditLogListQuery = {}) => {
    const q = new URLSearchParams();
    if (query.entity) q.set('entity', query.entity);
    if (query.entityId) q.set('entityId', query.entityId);
    if (query.action) q.set('action', query.action);
    if (query.actorId) q.set('actorId', query.actorId);
    if (query.limit) q.set('limit', String(query.limit));
    const qs = q.toString();
    return apiGet<AuditLogDto[]>(`/audit-logs${qs ? `?${qs}` : ''}`);
  },
};
