import { AppDataSource, Assignment, Company, UserRole } from '@fin-bridge/db';
import { In } from 'typeorm';
import { ForbiddenError, NotFoundError } from './errors';

export type AccessUser = {
  role: string;
  tenantId: string | null;
  companyId: string | null;
  sub: string;
};

export async function getAccountantCompanyIds(accountantId: string): Promise<string[]> {
  const assignments = await AppDataSource.getRepository(Assignment).find({
    where: { accountantId },
  });
  return assignments.map((a) => a.companyId);
}

export async function assertCompanyAccess(companyId: string, user: AccessUser): Promise<void> {
  if (user.role === UserRole.PLATFORM_ADMIN) return;

  const company = await AppDataSource.getRepository(Company).findOne({
    where: { id: companyId },
  });
  if (!company) throw new NotFoundError('Company not found');

  if (user.role === UserRole.FIRM_ADMIN) {
    if (company.tenantId !== user.tenantId) throw new ForbiddenError();
    return;
  }

  if (user.role === UserRole.ACCOUNTANT) {
    if (company.tenantId !== user.tenantId) throw new ForbiddenError();
    const ids = await getAccountantCompanyIds(user.sub);
    if (!ids.includes(companyId)) throw new ForbiddenError('Company not assigned to you');
    return;
  }

  if (company.id !== user.companyId) throw new ForbiddenError();
}

export async function resolveCompanyIdsForList(
  user: AccessUser,
  requestedCompanyId?: string,
): Promise<string[] | null> {
  if (user.role === UserRole.COMPANY_ADMIN || user.role === UserRole.COMPANY_USER) {
    return user.companyId ? [user.companyId] : [];
  }

  if (user.role === UserRole.ACCOUNTANT) {
    const assigned = await getAccountantCompanyIds(user.sub);
    if (requestedCompanyId) {
      if (!assigned.includes(requestedCompanyId)) throw new ForbiddenError();
      return [requestedCompanyId];
    }
    return assigned;
  }

  if (requestedCompanyId) return [requestedCompanyId];
  return null;
}

export function companyWhereClause(
  companyIds: string[] | null,
  field: 'companyId' = 'companyId',
): Record<string, unknown> | undefined {
  if (companyIds === null) return undefined;
  if (companyIds.length === 0) {
    return { [field]: In(['00000000-0000-0000-0000-000000000000']) };
  }
  return { [field]: In(companyIds) };
}
