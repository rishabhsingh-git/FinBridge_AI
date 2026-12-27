import 'reflect-metadata';
import { DataSource, DataSourceOptions } from 'typeorm';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

import {
  Agreement,
  Assignment,
  AuditLog,
  Company,
  Document,
  DocumentComment,
  DocumentEvent,
  DocumentClarification,
  MISReport,
  PaymentHead,
  RefreshToken,
  Subscription,
  Tenant,
  Transaction,
  User,
} from './entities';

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.POSTGRES_HOST ?? 'localhost',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  username: process.env.POSTGRES_USER ?? 'finbridge',
  password: process.env.POSTGRES_PASSWORD ?? 'finbridge_dev_pw',
  database: process.env.POSTGRES_DB ?? 'finbridge',
  synchronize: process.env.NODE_ENV !== 'production',
  logging: process.env.DB_LOGGING === 'true',
  entities: [
    Tenant,
    Company,
    User,
    PaymentHead,
    Assignment,
    Document,
  DocumentComment,
  DocumentEvent,
  DocumentClarification,
  Transaction,
    MISReport,
    AuditLog,
    RefreshToken,
    Subscription,
    Agreement,
  ],
  migrations: [path.join(__dirname, 'migrations/*.{ts,js}')],
  migrationsTableName: 'typeorm_migrations',
};

export const AppDataSource = new DataSource(dataSourceOptions);
