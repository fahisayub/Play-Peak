import type { Database } from '../../platform/database';
import type { Charge } from '../../platform/payments/payment.port';
import type { PaymentRegistry } from '../../platform/payments/payment.registry';
import type { AddressRepository } from '../addresses';
import type { BundleCategoryId, CartRepository } from '../carts';
import type { PaymentRepository } from '../payments';
import type { ProductRepository } from '../products';
import type { OrderView } from './order.presenter';
import type { OrderRecord, OrderRepository } from './order.repository';

/** Everything checkout needs, handed in by `composition.ts` so tests can pass fakes (docs/ARCHITECTURE.md §3). */
export interface CheckoutDeps {
  database: Database;
  orders: OrderRepository;
  payments: PaymentRepository;
  carts: CartRepository;
  addresses: AddressRepository;
  products: Pick<ProductRepository, 'findStockByIds' | 'holdStock' | 'releaseStock' | 'takeStock'>;
  registry: PaymentRegistry;
  /** The category the bundle deal applies to, so checkout prices the cart exactly as the cart screen does. */
  bundleCategoryId: BundleCategoryId;
  /** Taken before the checkout transaction, never inside it (docs/DATA-MODEL.md §1). */
  nextOrderNumber: () => Promise<string>;
  now: () => Date;
  /** Tells the people who run the shop that something about money needs a look. Never shown to a shopper. */
  report: (message: string, about: { paymentId?: string; error?: unknown }) => void;
  /** Shows an order the way the shopper sees it, so the checkout answer never carries internal fields. */
  presentOrder: (order: OrderRecord) => Promise<OrderView>;
}

/** What finishing a payment led to. `out_of_stock` means the money is being returned and no order exists. */
export type CompletionResult =
  | { kind: 'order'; order: OrderRecord; created: boolean }
  | { kind: 'out_of_stock' }
  /** Money arrived for a payment we had already closed, and is being returned. */
  | { kind: 'late_refund' }
  | { kind: 'duplicate' }
  | { kind: 'ignored' };

export interface EventMark {
  provider: string;
  eventId: string;
}

/** What came with the news that a payment was paid. */
export interface PaidNews {
  /** The webhook event that brought it, recorded in the same transaction as its work. */
  event?: EventMark;
  /** What the provider says it took. Checked against our record before anything is made of it. */
  charge?: Charge;
}
