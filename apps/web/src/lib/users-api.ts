'use client';

import type { UserRole } from '@fin-bridge/types';
import { apiDelete, apiGet, apiPatch, apiPost } from './api-client';

export interface UserListItem {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: string;
  tenantId: string | null;
  companyId: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface InviteUserRequest {
  email: string;
  name: string;
  password: string;
  role: UserRole;
  companyId?: string;
}

export interface AccountantAssignment {
  assignmentId: string;
  companyId: string;
  companyName: string;
  isPrimary: boolean;
}

export const usersApi = {
  list: (role?: UserRole) =>
    apiGet<UserListItem[]>(`/users${role ? `?role=${role}` : ''}`),

  invite: (body: InviteUserRequest) =>
    apiPost<UserListItem, InviteUserRequest>('/users', body),

  update: (id: string, body: { status?: 'ACTIVE' | 'SUSPENDED' | 'INVITED'; name?: string }) =>
    apiPatch<UserListItem, typeof body>(`/users/${id}`, body),

  assignments: (accountantId: string) =>
    apiGet<AccountantAssignment[]>(`/users/${accountantId}/assignments`),

  addAssignment: (accountantId: string, companyId: string) =>
    apiPost<AccountantAssignment, { companyId: string }>(
      `/users/${accountantId}/assignments`,
      { companyId },
    ),

  removeAssignment: (accountantId: string, companyId: string) =>
    apiDelete<{ unassigned: true }>(`/users/${accountantId}/assignments/${companyId}`),
};
