
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/env.js';
import { logger } from '../infrastructure/logging/logger.js';
import { createApp } from './app.js';
import { buildContainer } from './container.js';

async function bootstrap(): Promise<void> {
  await connectDatabase(env.mongodbUri);

  const container = buildContainer();
  const app = createApp(container);

  // Listen on all network interfaces for physical-device access
  const host = '0.0.0.0';

  const server = app.listen(env.port, host, () => {
    logger.info(
      `Autivo API listening on http://${host}:${env.port} [env=${env.nodeEnv}]`
    );
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received — shutting down gracefully`);

    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrap().catch((error) => {
  logger.error('Failed to start Autivo API', error);
  process.exit(1);
});
