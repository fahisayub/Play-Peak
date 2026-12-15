import { AppError } from '../../platform/http/app-error';
import {
  toOrderView,
  toSummaryView,
  type OrderSummaryView,
  type OrderView,
} from './order.presenter';
import type { OrderRecord } from './order.repository';
import type { Database } from '../../platform/database';
import type { OrderRepository } from './order.repository';
import type { ProductRepository } from '../products';
import { canCancelOrder } from '@playpeak/shared';

export interface OrderServiceDeps {
  orders: OrderRepository;
  products: Pick<ProductRepository, 'findStockByIds' | 'returnStock'>;
  database: Database;
  now: () => Date;
}

export interface OrderService {
  list(
    userId: string,
    paging: { page: number; pageSize: number },
  ): Promise<{ items: OrderSummaryView[]; total: number }>;
  get(userId: string, id: string): Promise<OrderView>;
  cancel(userId: string, id: string): Promise<OrderView>;
  /** An order the caller already holds, as the shopper sees it (used right after checkout). */
  present(order: OrderRecord): Promise<OrderView>;
}

const notFound = () => new AppError('NOT_FOUND', "We couldn't find that order.");

export function createOrderService({
  orders,
  products,
  database,
  now,
}: OrderServiceDeps): OrderService {
  /** The slug of each game that is still on sale, so the order page links only to pages that exist. */
  async function slugsFor(order: OrderRecord): Promise<Map<string, string>> {
    const found = await products.findStockByIds(order.items.map((line) => line.productId));
    return new Map(
      found.filter((product) => !product.archived).map((product) => [product.id, product.slug]),
    );
  }

  async function ownOrder(userId: string, id: string): Promise<OrderRecord> {
    const order = await orders.findOwned(userId, id);
    if (!order) throw notFound();
    return order;
  }

  return {
    async present(order) {
      return toOrderView(order, await slugsFor(order));
    },

    async list(userId, paging) {
      const { items, total } = await orders.listOwned(userId, paging);
      return { items: items.map(toSummaryView), total };
    },

    async get(userId, id) {
      const order = await ownOrder(userId, id);
      return toOrderView(order, await slugsFor(order));
    },

    async cancel(userId, id) {
      const order = await ownOrder(userId, id);
      if (!canCancelOrder(order.status)) throw cannotCancel();
      // Both changes or neither, and only the call that really changed the status puts the stock back (ORD-2).
      const cancelled = await database.runInTransaction(async (tx) => {
        const changed = await orders.cancelIfPlaced({ userId, id, at: now() }, tx);
        if (changed) await products.returnStock(changed.items, tx);
        return changed;
      });
      if (!cancelled) throw cannotCancel();
      return toOrderView(cancelled, await slugsFor(cancelled));
    },
  };
}

function cannotCancel(): AppError {
  return new AppError('INVALID_STATE', 'Only an order that is still Placed can be cancelled.');
}
