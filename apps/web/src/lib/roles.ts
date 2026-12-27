import { ROLES, type UserRole } from '@fin-bridge/types';

export const ROLE_HOME: Record<UserRole, string> = {
  [ROLES.PLATFORM_ADMIN]: '/platform',
  [ROLES.FIRM_ADMIN]: '/firm',
  [ROLES.ACCOUNTANT]: '/review',
  [ROLES.COMPANY_ADMIN]: '/workspace',
  [ROLES.COMPANY_USER]: '/workspace',
};

export function homeForRole(role: UserRole | undefined): string {
  if (!role) return '/login';
  return ROLE_HOME[role] ?? '/login';
}
