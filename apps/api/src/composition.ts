import type { Express } from 'express';
import { createApp } from './app';
import { composeBuying } from './composition-buying';
import type { ApiSettings } from './config/settings';
import { authRoutes } from './modules/auth';
import {
  categoryRoutes,
  createCategoryController,
  createCategoryService,
  createMongoCategoryRepository,
} from './modules/categories';
import {
  createMongoProductRepository,
  createProductController,
  createProductService,
  productRoutes,
} from './modules/products';
import type { CheckoutService } from './modules/orders';
import { createBetterAuthIdentity } from './platform/auth/providers/better-auth/better-auth.identity';
import type { IdentityProvider } from './platform/auth/identity.port';
import type { ImageStorage } from './platform/storage/storage.port';
import { connectDatabase, type MongoDatabase } from './platform/database';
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
export async function compose(settings: ApiSettings): Promise<Composition> {
  const production = settings.NODE_ENV === 'production';
  const logger = createPinoLogger({ level: logLevel(settings) });
  // Sentry joins here in Phase 5; until then reports are kept in memory and nothing leaves the server.
  const reporter = createMemoryReporter();
  const database = await connectDatabase(settings.MONGODB_URI);
  const { provider: identity } = createBetterAuthIdentity(database.connection, {
    secret: settings.BETTER_AUTH_SECRET,
    baseUrl: settings.BETTER_AUTH_URL,
    production,
  });
  const { storage, kind } = chooseStorage(settings);
  const webOrigin = new URL(settings.BETTER_AUTH_URL).origin;
  const categories = createMongoCategoryRepository(database.connection);
  const productRepository = createMongoProductRepository(database.connection);
  const imageUrl = (key: string) => storage.publicUrl(key);
  const products = createProductService({ products: productRepository, categories, imageUrl });
  const buying = composeBuying({
    settings,
    database,
    identity,
    products: productRepository,
    imageUrl,
  });
  const app = createApp({
    settings,
    logger,
    reporter,
    database,
    mount: (api) => {
      api.use(categoryRoutes(createCategoryController(createCategoryService(categories))));
      api.use(productRoutes(createProductController(products)));
      buying.mountApi(api);
    },
    beforeJson: (server) => {
      buying.mountWebhooks(server);
      server.use(
        '/api/auth',
        authRoutes({ identity, webOrigin, internalKey: settings.INTERNAL_API_KEY }),
      );
      if (kind === 'local') {
        server.use(LOCAL_IMAGES_ROUTE, localImageRoutes(storage, localImagesDirectory()));
      }
    },
  });
  return { app, database, identity, storage, logger, reporter, checkout: buying.checkout };
}
