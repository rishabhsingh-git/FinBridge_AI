import { AppDataSource } from '@fin-bridge/db';
import { logger } from '../config/logger';

/**
 * On a fresh prod DB (synchronize is off in production) no tables exist, so the
 * patches below — which assume base tables — fail. Create the base schema once
 * by running synchronize() only when the schema is empty. On an already-populated
 * DB this is a no-op, so it is safe to leave in place.
 */
export async function ensureBaseSchema(): Promise<void> {
  const [{ exists }] = await AppDataSource.query<{ exists: boolean }[]>(
    `SELECT to_regclass('public.tenants') IS NOT NULL AS exists;`,
  );
  if (exists) return;

  logger.info('base schema missing — creating tables via synchronize()');
  await AppDataSource.synchronize();
  logger.info('✓ base schema created');
}

/** Idempotent schema patches (Docker prod does not use synchronize). */
export async function applyDbPatches(): Promise<void> {
  try {
    await AppDataSource.query(`
      ALTER TABLE payment_heads ADD COLUMN IF NOT EXISTS "businessType" varchar(80);
      ALTER TABLE payment_heads ADD COLUMN IF NOT EXISTS "aiKeywords" text;
      ALTER TABLE payment_heads ADD COLUMN IF NOT EXISTS "vendorPatterns" text;
      ALTER TABLE payment_heads ADD COLUMN IF NOT EXISTS "applicableIndustries" text;
    `);
    await AppDataSource.query(`
      ALTER TABLE mis_reports ADD COLUMN IF NOT EXISTS "publishedById" uuid;
    `);
    await AppDataSource.query(`
      ALTER TABLE transactions ADD COLUMN IF NOT EXISTS "escalatedAt" timestamptz;
      ALTER TABLE transactions ADD COLUMN IF NOT EXISTS "accountantTouchedAt" timestamptz;
    `);
    await AppDataSource.query(`
      UPDATE transactions
      SET "escalatedAt" = COALESCE("escalatedAt", now())
      WHERE "escalatedAt" IS NULL
        AND (
          "aiConfidence" < 0.7
          OR COALESCE(jsonb_array_length(anomalies), 0) > 0
        );
    `);
    await AppDataSource.query(`
      CREATE TABLE IF NOT EXISTS document_comments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "documentId" uuid NOT NULL,
        "authorId" uuid NOT NULL,
        body text NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_document_comments_doc ON document_comments ("documentId", "createdAt");
    `);
    await AppDataSource.query(`
      CREATE TABLE IF NOT EXISTS document_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "documentId" uuid NOT NULL,
        "eventType" varchar(80) NOT NULL,
        "actorKind" varchar(40) NOT NULL DEFAULT 'SYSTEM',
        "actorId" uuid,
        summary text,
        metadata jsonb,
        "durationMs" int,
        "createdAt" timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_document_events_doc ON document_events ("documentId", "createdAt");
    `);
    await AppDataSource.query(`
      CREATE TABLE IF NOT EXISTS document_clarifications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "tenantId" uuid NOT NULL,
        "documentId" uuid NOT NULL,
        "transactionId" uuid,
        "requestedById" uuid NOT NULL,
        "requestType" varchar(60) NOT NULL,
        priority varchar(20) NOT NULL DEFAULT 'MEDIUM',
        status varchar(20) NOT NULL DEFAULT 'OPEN',
        message text NOT NULL,
        reply text,
        "repliedById" uuid,
        "repliedAt" timestamptz,
        "resolvedById" uuid,
        "resolvedAt" timestamptz,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_document_clarifications_doc ON document_clarifications ("documentId", status);
    `);
  } catch (err) {
    logger.warn({ err }, 'schema patch skipped or failed');
  }
}
