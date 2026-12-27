export const ROLES = {
  PLATFORM_ADMIN: 'PLATFORM_ADMIN',
  FIRM_ADMIN: 'FIRM_ADMIN',
  ACCOUNTANT: 'ACCOUNTANT',
  COMPANY_ADMIN: 'COMPANY_ADMIN',
  COMPANY_USER: 'COMPANY_USER',
} as const;

export type UserRole = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<UserRole, string> = {
  PLATFORM_ADMIN: 'Platform Admin',
  FIRM_ADMIN: 'Firm Admin',
  ACCOUNTANT: 'Accountant',
  COMPANY_ADMIN: 'Company Admin',
  COMPANY_USER: 'Company User',
};

export const FIRM_ROLES: UserRole[] = ['FIRM_ADMIN', 'ACCOUNTANT'];
export const COMPANY_ROLES: UserRole[] = ['COMPANY_ADMIN', 'COMPANY_USER'];
