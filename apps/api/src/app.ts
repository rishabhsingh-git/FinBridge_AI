import 'reflect-metadata';
import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import pinoHttp from 'pino-http';
import { env } from './config/env';
import { logger } from './config/logger';
import { errorHandler, notFoundHandler } from './core/middleware/error-handler';
import { requestId } from './core/middleware/request-id';

import authRoutes from './modules/auth/auth.routes';
import tenantRoutes from './modules/tenants/tenants.routes';
import companyRoutes from './modules/companies/companies.routes';
import userRoutes from './modules/users/users.routes';
import paymentHeadRoutes from './modules/payment-heads/payment-heads.routes';
import documentRoutes from './modules/documents/documents.routes';
import transactionRoutes from './modules/transactions/transactions.routes';
import reportRoutes from './modules/reports/reports.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import copilotRoutes from './modules/copilot/copilot.routes';
import auditLogRoutes from './modules/audit-logs/audit-logs.routes';
import billingRoutes from './modules/billing/billing.routes';
import agreementRoutes from './modules/agreements/agreements.routes';

export function createApp(): Express {
  const app: Express = express();

  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: env.API_CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(
    express.json({
      limit: '10mb',
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );
  app.use(express.urlencoded({ extended: true }));
  app.use(requestId);
  app.use(
    pinoHttp({
      logger,
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      autoLogging: { ignore: (req) => req.url === '/health' },
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'finbridge-api', timestamp: new Date().toISOString() });
  });

  app.use('/v1/auth', authRoutes);
  app.use('/v1/tenants', tenantRoutes);
  app.use('/v1/companies', companyRoutes);
  app.use('/v1/users', userRoutes);
  app.use('/v1/payment-heads', paymentHeadRoutes);
  app.use('/v1/documents', documentRoutes);
  app.use('/v1/transactions', transactionRoutes);
  app.use('/v1/reports', reportRoutes);
  app.use('/v1/dashboard', dashboardRoutes);
  app.use('/v1/copilot', copilotRoutes);
  app.use('/v1/audit-logs', auditLogRoutes);
  app.use('/v1/billing', billingRoutes);
  app.use('/v1/agreements', agreementRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
