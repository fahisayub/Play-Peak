import type { Express } from 'express';
import { createApp } from './app';
import { composeShop } from './composition-shop';
import type { ApiSettings } from './config/settings';
import { authRoutes } from './modules/auth';
import type { CheckoutService } from './modules/orders';
import { createBetterAuthIdentity } from './platform/auth/providers/better-auth/better-auth.identity';
import type { IdentityProvider } from './platform/auth/identity.port';
import type { ImageStorage } from './platform/storage/storage.port';
import { connectDatabase, type MongoDatabase } from './platform/database';
import { createSentryReporter } from './platform/error-reporting/providers/sentry/sentry.reporter';
import { createMemoryReporter } from './platform/error-reporting/providers/memory/memory.reporter';
import type { ErrorReporter } from './platform/error-reporting/error-reporter.port';
import { localImageRoutes } from './platform/storage/local-images.routes';
import {
  chooseStorage,
  LOCAL_IMAGES_ROUTE,
  localImagesDirectory,
} from './platform/storage/storage.choice';
import { createPinoLogger } from './platform/logging/providers/pino/pino.logger';
import type { Logger } from './platform/logging/logger.port';

export interface Composition {
  app: Express;
  database: MongoDatabase;
  identity: IdentityProvider;
  storage: ImageStorage;
  logger: Logger;
  reporter: ErrorReporter;
  checkout: CheckoutService;
}

/** Tests stay quiet; production logs what happened, development also logs detail. */
const logLevel = (settings: ApiSettings) =>
  settings.NODE_ENV === 'production' ? 'info' : settings.NODE_ENV === 'test' ? 'silent' : 'debug';

/** The one place that chooses adapters and wires everything together (ARCHITECTURE.md §3). */
export async function compose(
  settings: ApiSettings,
  options: { storage?: ImageStorage } = {},
): Promise<Composition> {
  const production = settings.NODE_ENV === 'production';
  const logger = createPinoLogger({ level: logLevel(settings) });
  // Sentry when an address is set; otherwise reports are kept in memory and nothing leaves the server.
  const reporter = settings.SENTRY_DSN
    ? createSentryReporter({ dsn: settings.SENTRY_DSN, environment: settings.NODE_ENV })
    : createMemoryReporter();
  const database = await connectDatabase(settings.MONGODB_URI);
  const { provider: identity } = createBetterAuthIdentity(database.connection, {
    secret: settings.BETTER_AUTH_SECRET,
    baseUrl: settings.BETTER_AUTH_URL,
    production,
  });
  // Tests hand in their own storage so they never touch the disk; everything else is chosen by settings.
  const { storage, kind } = options.storage
    ? { storage: options.storage, kind: 'injected' as const }
    : chooseStorage(settings);
  const webOrigin = new URL(settings.BETTER_AUTH_URL).origin;
  const shop = composeShop({ settings, database, identity, storage });
  const app = createApp({
    settings,
    logger,
    reporter,
    database,
    mount: shop.mountApi,
    beforeJson: (server) => {
      shop.mountWebhooks(server);
      server.use(
        '/api/auth',
        authRoutes({
          identity,
          webOrigin,
          internalKey: settings.INTERNAL_API_KEY,
          attemptsPerMinute: settings.AUTH_ATTEMPTS_PER_MINUTE,
        }),
      );
      if (kind === 'local') {
        server.use(LOCAL_IMAGES_ROUTE, localImageRoutes(storage, localImagesDirectory()));
      }
    },
  });
  return { app, database, identity, storage, logger, reporter, checkout: shop.checkout };
}
