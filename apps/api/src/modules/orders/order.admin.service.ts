import { nextOrderStatus, type OrderStatus } from '@playpeak/shared';
import type { IdentityProvider } from '../../platform/auth/identity.port';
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

export interface AdminOrderView extends OrderView {
  customer: { id: string; name: string; email: string } | null;
  payment: AdminOrderRecord['paymentResult'];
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
}

const notFound = () => new AppError('NOT_FOUND', "We couldn't find that order.");

export function createOrderAdminService(deps: {
  orders: AdminOrderRepository;
  identity: IdentityProvider;
  now: () => Date;
}): OrderAdminService {
  const { orders, identity, now } = deps;

  async function view(order: AdminOrderRecord): Promise<AdminOrderView> {
    const customer = await identity.getUser(order.userId);
    return {
      ...toOrderView(order, new Map()),
      customer: customer && { id: customer.id, name: customer.name, email: customer.email },
      payment: order.paymentResult,
      nextStatus: nextOrderStatus(order.status),
    };
  }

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
  };
}
