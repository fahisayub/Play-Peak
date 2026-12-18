import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { REQUEST_BODY_LIMIT_BYTES } from '@playpeak/shared';
import type { ApiSettings } from './config/settings';
import { healthRoutes } from './modules/health';
import type { Database } from './platform/database';
import type { ErrorReporter } from './platform/error-reporting/error-reporter.port';
import { errorHandler, notFoundHandler } from './platform/http/error-handler';
import { originGuard } from './platform/http/origin-guard';
import { requestId } from './platform/http/request-id';
import { requestLogger } from './platform/http/request-logger';
import type { Logger } from './platform/logging/logger.port';

export interface AppDeps {
  settings: ApiSettings;
  logger: Logger;
  reporter: ErrorReporter;
  database: Database;
  /** Extra routers mounted before the JSON parser (the sign-in library reads its own body). */
  beforeJson?: (app: Express) => void;
  /** Feature routers for `/api/v1`, added by the composition file. */
  mount?: (api: Router) => void;
}

/** Built without listening, so tests can call it directly (Build plan 2.3). */
export function createApp({
  settings,
  logger,
  reporter,
  database,
  beforeJson,
  mount,
}: AppDeps): Express {
  const app = express();
  const webOrigin = new URL(settings.BETTER_AUTH_URL).origin;

  app.set('trust proxy', settings.TRUST_PROXY_HOPS);
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(requestLogger(logger));
  // The API is never a search result (docs/SEO.md section 1).
  app.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex');
    next();
  });
  app.use(helmet());
  app.use(cors({ origin: webOrigin, credentials: true }));
  beforeJson?.(app);
  app.use(express.json({ limit: REQUEST_BODY_LIMIT_BYTES }));

  const api = Router();
  api.use(originGuard([webOrigin]));
  mount?.(api);
  app.use('/api', healthRoutes(database));
  app.use('/api/v1', api);

  app.use(notFoundHandler());
  app.use(errorHandler({ logger, reporter }));
  return app;
}
