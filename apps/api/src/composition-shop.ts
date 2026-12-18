import type { Express, Router } from 'express';
import { composeAdmin } from './composition-admin';
import type { TeamService } from './modules/team';
import { composeBuying } from './composition-buying';
import { composeReviews } from './composition-reviews';
import type { ApiSettings } from './config/settings';
import {
  categoryRoutes,
  createCategoryController,
  createCategoryService,
  createMongoCategoryRepository,
} from './modules/categories';
import type { CheckoutService } from './modules/orders';
import {
  createMongoProductRepository,
  createProductController,
  createProductService,
  productRoutes,
} from './modules/products';
import type { IdentityProvider } from './platform/auth/identity.port';
import type { MongoDatabase } from './platform/database';
import type { ErrorReporter } from './platform/error-reporting/error-reporter.port';
import type { Logger } from './platform/logging/logger.port';
import type { ImageStorage } from './platform/storage/storage.port';

export interface ShopDeps {
  logger: Logger;
  reporter: ErrorReporter;
  settings: ApiSettings;
  database: MongoDatabase;
  identity: IdentityProvider;
  storage: ImageStorage;
}

export interface Shop {
  /** Every feature router, for `/api/v1`. */
  mountApi: (api: Router) => void;
  /** Provider webhooks, which read the raw body and so go before the JSON parser. */
  mountWebhooks: (server: Express) => void;
  checkout: CheckoutService;
  team: TeamService;
}

/** The shop's own features: catalogue, buying, reviews and account, and admin (docs/ARCHITECTURE.md §3). */
export function composeShop(deps: ShopDeps): Shop {
  const { settings, database, identity, storage, logger, reporter } = deps;
  const categories = createMongoCategoryRepository(database.connection);
  const products = createMongoProductRepository(database.connection);
  const imageUrl = (key: string) => storage.publicUrl(key);
  const catalogue = createProductService({ products, categories, imageUrl });
  const buying = composeBuying({ ...deps, products, categories, imageUrl });
  const reviews = composeReviews({
    settings,
    database,
    identity,
    products,
    carts: buying.carts,
    addresses: buying.addresses,
    logger,
    reporter,
  });
  const admin = composeAdmin({
    settings,
    database,
    identity,
    storage,
    categories,
    products,
    checkout: buying.checkout,
    refunds: buying.refunds,
    extraRoutes: [reviews.adminRoutes],
  });
  return {
    checkout: buying.checkout,
    team: admin.team,
    mountWebhooks: buying.mountWebhooks,
    mountApi(api) {
      api.use(categoryRoutes(createCategoryController(createCategoryService(categories))));
      api.use(productRoutes(createProductController(catalogue)));
      buying.mountApi(api);
      reviews.mountApi(api);
      admin.mountApi(api);
    },
  };
}
