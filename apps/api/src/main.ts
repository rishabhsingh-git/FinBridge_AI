import 'reflect-metadata';
import { createServer } from 'http';
import { AppDataSource } from '@fin-bridge/db';
import { env } from './config/env';
import { logger } from './config/logger';
import { createApp } from './app';
import { ensureBucket } from './core/storage';
import { initRealtime } from './core/realtime';
import { applyDbPatches, ensureBaseSchema } from './core/db-patches';

async function bootstrap(): Promise<void> {
  logger.info({ env: env.NODE_ENV }, 'starting FinBridge API');

  try {
    await AppDataSource.initialize();
    await ensureBaseSchema();
    await applyDbPatches();
    logger.info('✓ database connected');
  } catch (err) {
    logger.error({ err }, 'database connection failed');
    process.exit(1);
  }

  await ensureBucket().catch((err) => logger.warn({ err }, 'bucket setup skipped'));

  const app = createApp();
  const httpServer = createServer(app);
  initRealtime(httpServer);

  httpServer.listen(env.API_PORT, env.API_HOST, () => {
    logger.info(`✓ API listening on http://${env.API_HOST}:${env.API_PORT}`);
  });
}

bootstrap().catch((err) => {
  logger.error({ err }, 'fatal startup error');
  process.exit(1);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received');
  void AppDataSource.destroy().finally(() => process.exit(0));
});
