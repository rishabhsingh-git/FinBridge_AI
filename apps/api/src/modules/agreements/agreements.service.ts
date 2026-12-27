import { randomUUID } from 'crypto';
import {
  Agreement,
  AgreementStatus,
  AppDataSource,
  AuditAction,
  Tenant,
  TenantPlan,
} from '@fin-bridge/db';
import type {
  AgreementDto,
  AgreementExtractionResult,
  CreateAgreementRequest,
  PlanCode,
} from '@fin-bridge/types';
import { logger } from '../../config/logger';
import { audit } from '../../core/audit';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/errors';
import {
  BUCKET,
  buildPublicUrl,
  presignGetUrl,
  putObject,
} from '../../core/storage';
import {
  PLAN_CODE_TO_TENANT_PLAN,
  TENANT_PLAN_TO_PLAN_CODE,
} from '../billing/plans';
import { renderAgreementPdf } from './agreement-pdf';

const ONE_MONTH_MS = 30 * 86400_000;

function buildAgreementKey(agreementId: string, kind: 'draft' | 'signed', ext: string): string {
  const safeExt = ext.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'pdf';
  return `platform/agreements/${agreementId}/${kind}-${randomUUID()}.${safeExt}`;
}

function planToTenantPlan(code: PlanCode): TenantPlan {
  return PLAN_CODE_TO_TENANT_PLAN[code];
}

export async function toAgreementDto(
  a: Agreement,
  opts: { withUrls?: boolean } = {},
): Promise<AgreementDto> {
  const dto: AgreementDto = {
    id: a.id,
    slug: a.slug,
    firmName: a.firmName,
    businessAddress: a.businessAddress ?? null,
    gstNumber: a.gstNumber ?? null,
    plan: TENANT_PLAN_TO_PLAN_CODE[a.plan],
    primaryAdminName: a.primaryAdminName,
    primaryAdminEmail: a.primaryAdminEmail,
    signedBy: a.signedBy ?? null,
    signedAt: a.signedAt?.toISOString() ?? null,
    startDate: a.startDate.toISOString(),
    endDate: a.endDate.toISOString(),
    agreementPdfKey: a.agreementPdfKey ?? null,
    signedPdfKey: a.signedPdfKey ?? null,
    status: a.status,
    aiExtraction: (a.aiExtraction as AgreementExtractionResult | null) ?? null,
    extractionConfidence: a.extractionConfidence,
    failureReason: a.failureReason ?? null,
    createdById: a.createdById ?? null,
    provisionedTenantId: a.provisionedTenantId ?? null,
    provisionedAdminUserId: a.provisionedAdminUserId ?? null,
    provisionedAt: a.provisionedAt?.toISOString() ?? null,
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
  };
  if (opts.withUrls) {
    // Presign for in-tab preview only. Downloads go through the API
    // (/agreements/:id/download) so the client never holds a MinIO URL.
    try {
      if (a.agreementPdfKey) {
        dto.agreementPdfUrl = await presignGetUrl(a.agreementPdfKey, 900);
      }
      if (a.signedPdfKey) {
        dto.signedPdfUrl = await presignGetUrl(a.signedPdfKey, 900);
      }
    } catch (err) {
      logger.warn({ err, id: a.id }, 'failed to presign agreement urls');
    }
  }
  return dto;
}

export const agreementsService = {
  async createDraft(params: {
    body: CreateAgreementRequest;
    actorId: string;
  }): Promise<Agreement> {
    if (!params.body.declarationAccepted) {
      throw new BadRequestError('Declaration must be accepted');
    }
    const repo = AppDataSource.getRepository(Agreement);

    const slug = params.body.slug.toLowerCase().trim();
    // The slug becomes the tenant slug on Create Firm, so reject collisions
    // upfront against both existing agreements (provisioned or not) and tenants.
    const slugInUse =
      (await repo.findOne({ where: { slug } })) ||
      (await AppDataSource.getRepository(Tenant).findOne({ where: { slug } }));
    if (slugInUse) {
      throw new ConflictError(`Slug "${slug}" is already taken — choose another`);
    }

    const adminEmail = params.body.primaryAdminEmail.toLowerCase().trim();
    const now = new Date();
    const endDate = new Date(now.getTime() + ONE_MONTH_MS);

    const tenantPlan = planToTenantPlan(params.body.plan);

    const agreement = await repo.save(
      repo.create({
        slug,
        firmName: params.body.firmName,
        businessAddress: params.body.businessAddress ?? null,
        gstNumber: params.body.gstNumber ?? null,
        plan: tenantPlan,
        primaryAdminName: params.body.primaryAdminName,
        primaryAdminEmail: adminEmail,
        signedBy: params.body.signedBy,
        signedAt: now,
        startDate: now,
        endDate,
        status: AgreementStatus.DRAFT,
        createdById: params.actorId,
        metadata: {},
      }),
    );

    // Render + store PDF — the agreement document is the only artifact.
    const pdfBuffer = await renderAgreementPdf(agreement);
    const key = buildAgreementKey(agreement.id, 'draft', 'pdf');
    await putObject({ key, body: pdfBuffer, mimeType: 'application/pdf' });

    agreement.agreementPdfKey = key;
    agreement.status = AgreementStatus.DRAFT;
    await repo.save(agreement);

    await audit({
      actorId: params.actorId,
      action: AuditAction.CREATE,
      entity: 'Agreement',
      entityId: agreement.id,
      metadata: {
        firmName: agreement.firmName,
        plan: agreement.plan,
        primaryAdminEmail: agreement.primaryAdminEmail,
        endDate: endDate.toISOString(),
        bucket: BUCKET,
      },
    });

    return agreement;
  },

  async list(opts: { status?: AgreementStatus; limit?: number } = {}): Promise<Agreement[]> {
    const repo = AppDataSource.getRepository(Agreement);
    const where = opts.status ? { status: opts.status } : {};
    return repo.find({
      where,
      order: { createdAt: 'DESC' },
      take: Math.min(opts.limit ?? 100, 500),
    });
  },

  /**
   * Returns agreements that have a PDF on file but have not yet been used to
   * create a tenant — these are the candidate firms for the Create Firm dropdown.
   */
  async listOpenForFirmCreation(): Promise<Agreement[]> {
    const repo = AppDataSource.getRepository(Agreement);
    return repo
      .createQueryBuilder('a')
      .where('a.provisionedTenantId IS NULL')
      .andWhere('a.status != :prov', { prov: AgreementStatus.PROVISIONED })
      .andWhere('a.agreementPdfKey IS NOT NULL')
      .orderBy('a.createdAt', 'DESC')
      .take(200)
      .getMany();
  },

  async get(id: string): Promise<Agreement> {
    const repo = AppDataSource.getRepository(Agreement);
    const a = await repo.findOne({ where: { id } });
    if (!a) throw new NotFoundError('Agreement not found');
    return a;
  },

  buildPublicPdfUrl(key: string): string {
    return buildPublicUrl(key);
  },

  buildSignedKey(agreementId: string, ext = 'pdf'): string {
    return buildAgreementKey(agreementId, 'signed', ext);
  },
};
