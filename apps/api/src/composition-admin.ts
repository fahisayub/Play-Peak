import type { Router } from 'express';
import type { ApiSettings } from './config/settings';
import {
  categoryAdminRoutes,
  createCategoryAdminController,
  createCategoryAdminService,
  type CategoryRepository,
} from './modules/categories';
import {
  createCustomerController,
  createCustomerService,
  customerAdminRoutes,
} from './modules/customers';
import {
  createMongoAdminOrderRepository,
  createOrderAdminController,
  createOrderAdminService,
  orderAdminRoutes,
} from './modules/orders';
import {
  createMongoAdminProductRepository,
  createProductAdminController,
  createProductAdminService,
  productAdminRoutes,
  type ProductRepository,
} from './modules/products';
import { createAdminRouter } from './platform/auth/admin-router';
import type { IdentityProvider } from './platform/auth/identity.port';
import type { MongoDatabase } from './platform/database';
import type { ImageStorage } from './platform/storage/storage.port';

export interface AdminDeps {
  settings: ApiSettings;
  database: MongoDatabase;
  identity: IdentityProvider;
  storage: ImageStorage;
  categories: CategoryRepository;
  products: ProductRepository;
  /** Routers from other compositions that live under `/admin` (reviews). */
  extraRoutes?: Router[];
}

/** Wires everything under `/admin`: one router that checks the role, then each module's routes (API.md §9). */
export function composeAdmin(deps: AdminDeps): { mountApi: (api: Router) => void } {
  const { settings, database, identity, storage, categories, products, extraRoutes = [] } = deps;
  const { connection } = database;
  const now = () => new Date();
  const adminOrders = createMongoAdminOrderRepository(connection);
  const imageUrl = (key: string) => storage.publicUrl(key);

  const controllers = {
    categories: createCategoryAdminController(
      createCategoryAdminService({ categories, productCounts: () => products.countsByCategory() }),
    ),
    products: createProductAdminController(
      createProductAdminService({
        products: createMongoAdminProductRepository(connection),
        categories,
        storage,
        imageUrl,
        orderedProductIds: (ids) => adminOrders.orderedProductIds(ids),
        now,
      }),
    ),
    orders: createOrderAdminController(
      createOrderAdminService({ orders: adminOrders, identity, now }),
    ),
    customers: createCustomerController(createCustomerService(identity)),
  };

  return {
    mountApi(api) {
      const admin = createAdminRouter(identity, settings.INTERNAL_API_KEY);
      admin.use(categoryAdminRoutes(controllers.categories));
      admin.use(productAdminRoutes(controllers.products));
      admin.use(orderAdminRoutes(controllers.orders));
      admin.use(customerAdminRoutes(controllers.customers));
      for (const routes of extraRoutes) admin.use(routes);
      api.use('/admin', admin);
    },
  };
}
