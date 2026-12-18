import { canCancelAndRefund, nextOrderStatus, type OrderStatus } from '@playpeak/shared';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import type { Database } from '../../platform/database';
import type { PaymentRepository } from '../payments';
import type { ProductRepository } from '../products';
import type { OrderRefunds } from './order.service';
import { AppError } from '../../platform/http/app-error';
import {
  toOrderView,
  toSummaryView,
  type OrderSummaryView,
  type OrderView,
} from './order.presenter';
import type { AdminOrderRecord, AdminOrderRepository } from './order.admin.repository';

export interface AdminOrderRowView extends OrderSummaryView {
  customerName: string;
}

/** How the order was paid, for staff: the provider's ids are here, and only here (spec 007, RZP-11). */
export type AdminOrderPayment = AdminOrderRecord['paymentResult'] & {
  paymentId: string;
  providerPaymentRef: string | null;
  status: string | null;
  refundedAt: string | null;
};

export interface AdminOrderView extends OrderView {
  customer: { id: string; name: string; email: string } | null;
  payment: AdminOrderPayment;
  /** The only status the order may move to now, or null when it is final. */
  nextStatus: OrderStatus | null;
}

export interface OrderAdminService {
  list(query: {
    status?: OrderStatus;
    cursor?: string;
    limit: number;
  }): Promise<{ items: AdminOrderRowView[]; nextCursor: string | null }>;
  get(id: string): Promise<AdminOrderView>;
  moveTo(id: string, status: OrderStatus): Promise<AdminOrderView>;
  /** Cancels a Placed or Packed order, puts the games back and returns the money (spec 007, Q121). */
  cancelAndRefund(id: string, who: { staffId: string; reason: string }): Promise<AdminOrderView>;
}

const notFound = () => new AppError('NOT_FOUND', "We couldn't find that order.");

export interface OrderAdminDeps {
  orders: AdminOrderRepository;
  payments: Pick<PaymentRepository, 'findById'>;
  products: Pick<ProductRepository, 'returnStock'>;
  refunds: OrderRefunds;
  database: Database;
  identity: IdentityProvider;
  now: () => Date;
}

/** An order as staff see it: the shopper, how it was paid, and where it can go next. */
function orderViews({ payments, identity }: OrderAdminDeps) {
  async function paymentBlock(order: AdminOrderRecord): Promise<AdminOrderPayment> {
    const payment = await payments.findById(order.paymentId);
    return {
      ...order.paymentResult,
      paymentId: order.paymentId,
      providerPaymentRef: payment?.providerPaymentRef ?? null,
      status: payment?.status ?? null,
      refundedAt: payment?.refundedAt?.toISOString() ?? null,
    };
  }

  return async (order: AdminOrderRecord): Promise<AdminOrderView> => {
    const customer = await identity.getUser(order.userId);
    return {
      ...toOrderView(order, new Map()),
      customer: customer && { id: customer.id, name: customer.name, email: customer.email },
      payment: await paymentBlock(order),
      nextStatus: nextOrderStatus(order.status),
    };
  };
}

/** Status, stock and "money is owed" change together or not at all; only the call that moved the order does the rest. */
async function cancelOrder(
  { orders, products, refunds, database, now }: OrderAdminDeps,
  id: string,
  who: { staffId: string; reason: string },
): Promise<AdminOrderRecord> {
  const current = await orders.findById(id);
  if (!current) throw notFound();
  if (!canCancelAndRefund(current.status)) {
    throw new AppError(
      'INVALID_STATE',
      'Only an order that has not shipped can be cancelled and refunded.',
    );
  }
  const cancelled = await database.runInTransaction(async (tx) => {
    const changed = await orders.cancelOpen({ id, at: now() }, tx);
    if (changed) {
      await products.returnStock(changed.items, tx);
      await refunds.owe(changed.paymentId, tx, { by: who.staffId, note: who.reason });
    }
    return changed;
  });
  if (!cancelled) {
    throw new AppError('INVALID_STATE', 'This order was just changed. Reload and look again.');
  }
  await refunds.send(cancelled.paymentId);
  return cancelled;
}

export function createOrderAdminService(deps: OrderAdminDeps): OrderAdminService {
  const { orders, identity, now } = deps;
  const view = orderViews(deps);

  return {
    async list(query) {
      const { items, nextCursor } = await orders.list(query);
      const people = await identity.getUsersByIds([...new Set(items.map((row) => row.userId))]);
      const names = new Map(people.map((person) => [person.id, person.name]));
      return {
        items: items.map((row) => ({
          ...toSummaryView(row),
          customerName: names.get(row.userId) ?? 'Closed account',
        })),
        nextCursor,
      };
    },

    async get(id) {
      const order = await orders.findById(id);
      if (!order) throw notFound();
      return view(order);
    },

    async moveTo(id, status) {
      const current = await orders.findById(id);
      if (!current) throw notFound();
      const refused = () =>
        new AppError(
          'INVALID_STATE',
          `This order cannot move to ${status} from ${current.status}.`,
        );
      if (nextOrderStatus(current.status) !== status) throw refused();
      const moved = await orders.advance({ id, from: current.status, to: status, at: now() });
      if (!moved) throw refused();
      return view(moved);
    },

    async cancelAndRefund(id, who) {
      return view(await cancelOrder(deps, id, who));
    },
  };
}
