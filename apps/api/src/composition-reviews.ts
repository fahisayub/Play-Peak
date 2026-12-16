import type { Router } from 'express';
import type { ApiSettings } from './config/settings';
import type { CartRepository } from './modules/carts';
import type { AddressRepository } from './modules/addresses';
import { accountRoutes, createAccountController, createAccountService } from './modules/account';
import { createMongoOrderRepository } from './modules/orders';
import type { ProductRepository } from './modules/products';
import {
  createMongoReviewRepository,
  createReviewAdminController,
  createReviewAdminService,
  createReviewController,
  createReviewService,
  reviewAdminRoutes,
  reviewRoutes,
} from './modules/reviews';
import type { IdentityProvider } from './platform/auth/identity.port';
import type { MongoDatabase } from './platform/database';

export interface ReviewsDeps {
  settings: ApiSettings;
  database: MongoDatabase;
  identity: IdentityProvider;
  products: ProductRepository;
  carts: CartRepository;
  addresses: AddressRepository;
}

/** Reviews and the account page: both touch a shopper's own data, and closing an account removes reviews too. */
export function composeReviews(deps: ReviewsDeps): {
  mountApi: (api: Router) => void;
  adminRoutes: Router;
} {
  const { settings, database, identity, products, carts, addresses } = deps;
  const key = settings.INTERNAL_API_KEY;
  const reviews = createMongoReviewRepository(database.connection);
  const orders = createMongoOrderRepository(database.connection);
  const service = createReviewService({
    reviews,
    products,
    identity,
    database,
    deliveredOrderId: (userId, productId) => orders.findDeliveredOrderId(userId, productId),
  });
  const reviewController = createReviewController(service);
  const adminController = createReviewAdminController(
    createReviewAdminService({ reviews, products, database, now: () => new Date() }),
  );
  const account = createAccountController(
    createAccountService({
      identity,
      database,
      removers: [
        (userId, tx) => service.removeAllOf(userId, tx),
        (userId, tx) => carts.clear(userId, tx),
        (userId, tx) => addresses.removeAll(userId, tx),
      ],
    }),
  );
  return {
    mountApi(api) {
      api.use(reviewRoutes(reviewController, identity, key));
      api.use(accountRoutes(account, identity, key));
    },
    adminRoutes: reviewAdminRoutes(adminController),
  };
}
