import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';

import type { Container } from './container.js';
import { env } from '../config/env.js';
import { setupSwagger } from '../config/swagger/index.js';
import { errorHandlerMiddleware } from '../shared/middleware/error-handler.middleware.js';
import { notFoundMiddleware } from '../shared/middleware/not-found.middleware.js';
import { MEDIA_ROOT } from '../shared/storage/local-media.storage.js';
import { buildApiRouter } from './routes.js';

export function createApp(container: Container): Express {
  const app = express();

  app.disable('x-powered-by');
  // Never trust X-Forwarded-For unless the deployment explicitly says how many
  // proxies sit in front of the app — otherwise clients can spoof their IP and
  // bypass per-IP rate limiting.
  app.set('trust proxy', env.trustProxy);

  app.use(
    helmet({
      // Uploaded images are consumed by the mobile/web client from a different
      // origin than the API, so the default `same-origin` policy would block
      // them in a browser.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      // Parsed in config/env.ts: an explicit allowlist, `true` for `*`, or
      // `false` (no CORS headers) when nothing is configured.
      origin: env.corsOrigins,
    }),
  );
  app.use(express.json({ limit: '16kb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.static('public'));
  // Locally uploaded media (avatars, car photos). Paths stored in Mongo are
  // relative (`/images/...`) so the API can move hosts without migrations.
  app.use(
    '/images',
    express.static(MEDIA_ROOT, {
      fallthrough: true,
      maxAge: '7d',
      index: false,
    }),
  );
  app.use(morgan('dev', { skip: () => env.nodeEnv === 'test' }));

  app.use('/api/v1', buildApiRouter(container));

  if (env.swaggerEnabled) {
    setupSwagger(app);
  }

  app.use(notFoundMiddleware);
  app.use(errorHandlerMiddleware);

  return app;
}
