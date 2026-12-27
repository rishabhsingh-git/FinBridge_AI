import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuid } from 'uuid';
import { env } from '../config/env';
import { logger } from '../config/logger';

function createS3Client(endpoint: string): S3Client {
  return new S3Client({
    endpoint,
    region: env.S3_REGION,
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY,
      secretAccessKey: env.S3_SECRET_KEY,
    },
    forcePathStyle: env.S3_FORCE_PATH_STYLE,
  });
}

/** Server-side reads/writes (Docker: http://minio:9000). */
export const s3 = createS3Client(env.S3_ENDPOINT);

/** Presigned URLs for browsers — must use a host the user can reach (localhost:9000). */
const s3Presign = createS3Client(env.S3_PUBLIC_ENDPOINT);

export const BUCKET = env.S3_BUCKET;

export async function ensureBucket(): Promise<void> {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: BUCKET }));
    logger.info({ bucket: BUCKET }, 'S3 bucket ready');
  } catch {
    try {
      await s3.send(new CreateBucketCommand({ Bucket: BUCKET }));
      logger.info({ bucket: BUCKET }, 'S3 bucket created');
      // Public-read for development convenience (MinIO only)
      const policy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${BUCKET}/*`],
          },
        ],
      };
      await s3
        .send(new PutBucketPolicyCommand({ Bucket: BUCKET, Policy: JSON.stringify(policy) }))
        .catch(() => undefined);
    } catch (err) {
      logger.error({ err }, 'Failed to ensure bucket');
    }
  }
}

export function buildStorageKey(opts: {
  tenantId: string;
  companyId: string;
  fileName: string;
}): string {
  const safe = opts.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return `tenants/${opts.tenantId}/companies/${opts.companyId}/${uuid()}-${safe}`;
}

export async function presignPutUrl(opts: {
  key: string;
  mimeType: string;
  expiresIn?: number;
}): Promise<string> {
  const cmd = new PutObjectCommand({
    Bucket: BUCKET,
    Key: opts.key,
    ContentType: opts.mimeType,
  });
  return getSignedUrl(s3Presign, cmd, { expiresIn: opts.expiresIn ?? 900 });
}

export async function presignGetUrl(key: string, expiresIn = 900): Promise<string> {
  const cmd = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  return getSignedUrl(s3Presign, cmd, { expiresIn });
}

export function buildPublicUrl(key: string): string {
  return `${env.S3_PUBLIC_ENDPOINT.replace(/\/$/, '')}/${BUCKET}/${key}`;
}

export async function putObject(opts: {
  key: string;
  body: Buffer;
  mimeType: string;
}): Promise<void> {
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: opts.key,
      Body: opts.body,
      ContentType: opts.mimeType,
    }),
  );
}

export async function deleteObject(key: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  const out = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  const chunks: Buffer[] = [];
  // @ts-expect-error stream type from aws sdk
  for await (const chunk of out.Body) {
    chunks.push(chunk instanceof Buffer ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}
