import {
  AppDataSource,
  Assignment,
  Company,
  Document,
  User,
  UserRole,
} from '@fin-bridge/db';
import { NotFoundError } from '../../core/errors';
import { deleteObject } from '../../core/storage';

export async function loadAccountantsByCompanyIds(
  companyIds: string[],
  tenantId?: string,
): Promise<Map<string, Array<{ user: User; isPrimary: boolean }>>> {
  const map = new Map<string, Array<{ user: User; isPrimary: boolean }>>();
  if (!companyIds.length) return map;

  const qb = AppDataSource.getRepository(Assignment)
    .createQueryBuilder('a')
    .innerJoinAndSelect('a.accountant', 'accountant')
    .where('a.accountantId IS NOT NULL')
    .andWhere('a.companyId IN (:...companyIds)', { companyIds });

  if (tenantId) {
    qb.andWhere('a.tenantId = :tenantId', { tenantId });
  }

  const assignments = await qb.getMany();

  for (const a of assignments) {
    if (!a.accountant || a.accountant.role !== UserRole.ACCOUNTANT) continue;
    const list = map.get(a.companyId) ?? [];
    list.push({ user: a.accountant, isPrimary: a.isPrimary });
    map.set(a.companyId, list);
  }

  for (const [, list] of map) {
    list.sort((x, y) => Number(y.isPrimary) - Number(x.isPrimary));
  }
  return map;
}

export async function deleteCompanyPermanently(
  companyId: string,
  tenantId: string,
): Promise<void> {
  const company = await AppDataSource.getRepository(Company).findOne({
    where: { id: companyId, tenantId },
  });
  if (!company) throw new NotFoundError('Company not found');

  const docs = await AppDataSource.getRepository(Document).find({
    where: { companyId },
    select: { storageKey: true },
  });

  await AppDataSource.transaction(async (manager) => {
    await manager.getRepository(User).delete({ companyId });
    await manager.getRepository(Company).delete({ id: companyId, tenantId });
  });

  for (const doc of docs) {
    if (doc.storageKey) {
      await deleteObject(doc.storageKey).catch(() => undefined);
    }
  }
}
