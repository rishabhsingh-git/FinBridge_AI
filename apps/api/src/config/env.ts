import * as dotenv from 'dotenv';
import * as path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  API_PORT: z.coerce.number().default(4000),
  API_HOST: z.string().default('0.0.0.0'),
  API_BASE_URL: z.string().default('http://localhost:4000'),
  API_CORS_ORIGIN: z.string().default('http://localhost:3000'),

  POSTGRES_HOST: z.string().default('localhost'),
  POSTGRES_PORT: z.coerce.number().default(5432),
  POSTGRES_USER: z.string().default('finbridge'),
  POSTGRES_PASSWORD: z.string().default('finbridge_dev_pw'),
  POSTGRES_DB: z.string().default('finbridge'),

  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be ≥16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be ≥16 chars'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),

  AI_BASE_URL: z.string().default('http://localhost:8001'),
  AI_INTERNAL_TOKEN: z.string().default('internal_service_token_change_me'),

  S3_ENDPOINT: z.string().default('http://localhost:9000'),
  S3_PUBLIC_ENDPOINT: z.string().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_ACCESS_KEY: z.string().default('finbridge'),
  S3_SECRET_KEY: z.string().default('finbridge_dev_secret'),
  S3_BUCKET: z.string().default('finbridge-documents'),
  S3_FORCE_PATH_STYLE: z
    .string()
    .default('true')
    .transform((v) => v === 'true'),

  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  RAZORPAY_KEY_ID: z.string().default(''),
  RAZORPAY_KEY_SECRET: z.string().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),
  RAZORPAY_PLAN_STARTER_MONTHLY: z.string().default(''),
  RAZORPAY_PLAN_STARTER_YEARLY: z.string().default(''),
  RAZORPAY_PLAN_GROWTH_MONTHLY: z.string().default(''),
  RAZORPAY_PLAN_GROWTH_YEARLY: z.string().default(''),
  RAZORPAY_PLAN_ENTERPRISE_MONTHLY: z.string().default(''),
  RAZORPAY_PLAN_ENTERPRISE_YEARLY: z.string().default(''),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
