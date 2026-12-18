import type { Router } from 'express';
import type { ApiSettings } from './config/settings';
import {
  categoryAdminRoutes,
  createCategoryAdminController,
  createCategoryAdminService,
  type CategoryRepository,
} from './modules/categories';
import {
  createMongoTeamRepository,
  createTeamController,
  createTeamService,
  teamAdminRoutes,
  type TeamService,
} from './modules/team';
import {
  createCustomerController,
  createCustomerService,
  customerAdminRoutes,
} from './modules/customers';
import {
  createMongoAdminOrderRepository,
  createOrderAdminController,
  createOrderAdminService,
  createPaymentAdminController,
  createPaymentAdminService,
  orderAdminRoutes,
  paymentAdminRoutes,
  type CheckoutService,
  type OrderRefunds,
} from './modules/orders';
import {
  createMongoPaymentAdminRepository,
  createMongoPaymentRepository,
} from './modules/payments';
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
  /** What staff can do to a payment, and what cancelling an order does about the money. */
  checkout: Pick<CheckoutService, 'checkNow' | 'retryRefund'>;
  refunds: OrderRefunds;
  /** Routers from other compositions that live under `/admin` (reviews). */
  extraRoutes?: Router[];
}

/** The controllers for orders and payments, which share a few repositories and the checkout's money actions. */
function moneyControllers(deps: AdminDeps, now: () => Date) {
  const { database, identity, products, checkout, refunds } = deps;
  const { connection } = database;
  const orders = createMongoAdminOrderRepository(connection);
  const records = createMongoPaymentRepository(connection);
  return {
    orders: createOrderAdminController(
      createOrderAdminService({
        orders,
        payments: records,
        products,
        refunds,
        database,
        identity,
        now,
      }),
    ),
    payments: createPaymentAdminController(
      createPaymentAdminService({
        payments: createMongoPaymentAdminRepository(connection),
        records,
        orders,
        identity,
        actions: checkout,
      }),
    ),
    orderedProductIds: (ids: readonly string[]) => orders.orderedProductIds(ids),
  };
}

/** Wires everything under `/admin`: one router that checks the role, then each module's routes (docs/API.md §9). */
export function composeAdmin(deps: AdminDeps): {
  mountApi: (api: Router) => void;
  team: TeamService;
} {
  const { settings, database, identity, storage, categories, products, extraRoutes = [] } = deps;
  const { connection } = database;
  const now = () => new Date();
  const money = moneyControllers(deps, now);
  const imageUrl = (key: string) => storage.publicUrl(key);

  const team = createTeamService({
    identity,
    database,
    repository: createMongoTeamRepository(connection),
  });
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
        orderedProductIds: money.orderedProductIds,
        now,
      }),
    ),
    customers: createCustomerController(createCustomerService(identity)),
    team: createTeamController(team),
  };

  return {
    team,
    mountApi(api) {
      const admin = createAdminRouter(identity, settings.INTERNAL_API_KEY);
      admin.use(categoryAdminRoutes(controllers.categories));
      admin.use(productAdminRoutes(controllers.products));
      admin.use(orderAdminRoutes(money.orders));
      admin.use(paymentAdminRoutes(money.payments));
      admin.use(customerAdminRoutes(controllers.customers));
      admin.use(teamAdminRoutes(controllers.team));
      for (const routes of extraRoutes) admin.use(routes);
      api.use('/admin', admin);
    },
  };
}
