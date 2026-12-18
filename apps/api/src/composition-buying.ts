import { createHmac } from 'node:crypto';
import type { Express, Router } from 'express';
import type { ApiSettings } from './config/settings';
import {
  addressRoutes,
  createAddressController,
  createAddressService,
  createMongoAddressRepository,
  type AddressRepository,
} from './modules/addresses';
import {
  cartRoutes,
  createCartController,
  createBundleCategoryId,
  createCartService,
  createMongoCartRepository,
  type CartRepository,
} from './modules/carts';
import {
  checkoutRoutes,
  createCheckoutController,
  createCheckoutService,
  createMongoOrderRepository,
  createOrderController,
  createOrderService,
  orderRoutes,
  paymentWebhookRoutes,
  type CheckoutService,
} from './modules/orders';
import type { CategoryRepository } from './modules/categories';
import { createMongoPaymentRepository } from './modules/payments';
import type { CheckoutDeps } from './modules/orders/checkout.deps';
import { orderRefunds } from './modules/orders/refunds';
import type { ProductRepository } from './modules/products';
import type { IdentityProvider } from './platform/auth/identity.port';
import type { ErrorReporter } from './platform/error-reporting/error-reporter.port';
import type { Logger } from './platform/logging/logger.port';
import { nextOrderNumber, type MongoDatabase } from './platform/database';
import { chooseGeocoder } from './platform/geocoding/geocoder.choice';
import { createPaymentRegistry } from './platform/payments/payment.registry';
import { createFakeProvider } from './platform/payments/providers/fake/fake.provider';

export interface BuyingDeps {
  settings: ApiSettings;
  database: MongoDatabase;
  identity: IdentityProvider;
  products: ProductRepository;
  categories: Pick<CategoryRepository, 'findBySlug'>;
  imageUrl: (key: string) => string;
  logger: Logger;
  reporter: ErrorReporter;
}

export interface Buying {
  /** Cart, addresses, checkout and orders, for `/api/v1`. */
  mountApi: (api: Router) => void;
  /** Provider webhooks, which read the raw body and so go before the JSON parser. */
  mountWebhooks: (server: Express) => void;
  checkout: CheckoutService;
  /** Shared with the account composition, which empties them when an account is closed. */
  carts: CartRepository;
  addresses: AddressRepository;
}

/** Problems with money go to the log and to the error tool, with our payment id and nothing about the shopper. */
function paymentReport(logger: Logger, reporter: ErrorReporter) {
  return (message: string, about: { paymentId?: string; error?: unknown }) => {
    const { error, ...context } = about;
    const detail = error instanceof Error ? error.message : undefined;
    logger.error(message, { ...context, ...(detail ? { err: detail } : {}) });
    reporter.report(error ?? new Error(message), context);
  };
}

function paymentRegistry(settings: ApiSettings) {
  return createPaymentRegistry(settings.ENABLED_PAYMENT_PROVIDERS, {
    // The test payment signs its own webhooks with a secret derived from the sign-in secret, so none more is needed.
    fake: () =>
      createFakeProvider({
        production: settings.NODE_ENV === 'production',
        webhookSecret: createHmac('sha256', settings.BETTER_AUTH_SECRET)
          .update('fake-payment-webhook')
          .digest('hex'),
      }),
  });
}

function checkoutServices(shop: BuyingDeps, carts: CartRepository, addresses: AddressRepository) {
  const { settings, database, products, categories, logger, reporter } = shop;
  const { connection } = database;
  const orders = createMongoOrderRepository(connection);
  const now = () => new Date();
  const deps: CheckoutDeps = {
    database,
    orders,
    payments: createMongoPaymentRepository(connection),
    carts,
    addresses,
    products,
    registry: paymentRegistry(settings),
    bundleCategoryId: createBundleCategoryId(categories),
    nextOrderNumber: () => nextOrderNumber(connection),
    now,
    report: paymentReport(logger, reporter),
    presentOrder: (order) => orderService.present(order),
  };
  const orderService = createOrderService({
    orders,
    products,
    database,
    now,
    refunds: orderRefunds(deps),
  });
  const checkout = createCheckoutService(deps);
  return { orderService, checkout };
}

/** Wires everything a shopper needs to buy: the cart, addresses, payment providers, checkout and orders. */
export function composeBuying(deps: BuyingDeps): Buying {
  const { settings, database, identity, products, categories, imageUrl } = deps;
  const key = settings.INTERNAL_API_KEY;
  const carts = createMongoCartRepository(database.connection);
  const addresses = createMongoAddressRepository(database.connection);
  const { orderService, checkout } = checkoutServices(deps, carts, addresses);
  const bundleCategoryId = createBundleCategoryId(categories);
  const controllers = {
    cart: createCartController(createCartService({ carts, products, imageUrl, bundleCategoryId })),
    address: createAddressController(createAddressService(addresses, chooseGeocoder(settings))),
    checkout: createCheckoutController(checkout),
    order: createOrderController(orderService),
  };
  return {
    checkout,
    carts,
    addresses,
    mountApi: (api) => {
      api.use(cartRoutes(controllers.cart, identity, key));
      api.use(addressRoutes(controllers.address, identity, key));
      api.use(checkoutRoutes(controllers.checkout, identity, key));
      api.use(orderRoutes(controllers.order, identity, key));
    },
    mountWebhooks: (server) => void server.use(paymentWebhookRoutes(controllers.checkout, key)),
  };
}
