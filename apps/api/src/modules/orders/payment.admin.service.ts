import type { OrderStatus, PaymentStatus } from '@playpeak/shared';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import { AppError } from '../../platform/http/app-error';
import type { PaymentAdminRepository, PaymentRecord, PaymentRepository } from '../payments';
import type { AdminOrderRepository, OrderOfPayment } from './order.admin.repository';

export interface AdminPaymentRowView {
  id: string;
  createdAt: string;
  customerName: string;
  amountMinor: number;
  currency: string;
  method: string | null;
  status: PaymentStatus;
  order: { id: string; orderNumber: string } | null;
}

export interface AdminPaymentView extends AdminPaymentRowView {
  provider: string;
  /** The provider's own ids, to find the payment in their dashboard. */
  providerRef: string | null;
  providerPaymentRef: string | null;
  refundRef: string | null;
  refundedAt: string | null;
  failureReason: string | null;
  customer: { id: string; name: string; email: string } | null;
  items: { name: string; quantity: number; priceMinor: number }[];
  order: { id: string; orderNumber: string; status: OrderStatus } | null;
  timeline: { event: string; at: string; by: string | null; note: string | null }[];
  canCheck: boolean;
  canRetryRefund: boolean;
}

export interface PaymentAdminService {
  list(query: {
    status?: PaymentStatus;
    q?: string;
    cursor?: string;
    limit: number;
  }): Promise<{ items: AdminPaymentRowView[]; nextCursor: string | null; refundsDue: number }>;
  get(id: string): Promise<AdminPaymentView>;
  checkNow(id: string, staffId: string): Promise<AdminPaymentView>;
  retryRefund(id: string, staffId: string): Promise<AdminPaymentView>;
}

export interface PaymentAdminDeps {
  payments: PaymentAdminRepository;
  records: Pick<PaymentRepository, 'findById'>;
  orders: Pick<AdminOrderRepository, 'findByPaymentIds' | 'findByOrderNumber'>;
  identity: Pick<IdentityProvider, 'getUsersByIds' | 'listUsers'>;
  /** What the checkout side does for staff. */
  actions: {
    checkNow(paymentId: string, staffId: string): Promise<void>;
    retryRefund(paymentId: string, staffId: string): Promise<void>;
  };
}

const notFound = () => new AppError('NOT_FOUND', "We couldn't find that payment.");
const SEARCH_PEOPLE = 20;

/** What a search box entry could mean: an order number, a shopper's email, or any provider id. */
async function searchFor({ orders, identity }: PaymentAdminDeps, q: string) {
  const order = await orders.findByOrderNumber(q.toUpperCase());
  const people = q.includes('@')
    ? (await identity.listUsers({ q, limit: SEARCH_PEOPLE })).users
    : [];
  return {
    paymentIds: [...(order ? [order.paymentId] : []), q],
    userIds: people.map((person) => person.id),
    refs: [q],
  };
}

function rowOf(
  payment: PaymentRecord,
  names: Map<string, string>,
  order: OrderOfPayment | undefined,
): AdminPaymentRowView {
  return {
    id: payment.id,
    createdAt: payment.createdAt.toISOString(),
    customerName: names.get(payment.userId) ?? 'Closed account',
    amountMinor: payment.amountMinor,
    currency: payment.currency,
    method: payment.method ?? null,
    status: payment.status,
    order: order ? { id: order.id, orderNumber: order.orderNumber } : null,
  };
}

/** One payment with everything staff need, including who did each step on its timeline. */
async function detailOf(
  { orders, identity }: PaymentAdminDeps,
  payment: PaymentRecord,
): Promise<AdminPaymentView> {
  const [order] = await orders.findByPaymentIds([payment.id]);
  const staffIds = payment.history.flatMap((entry) => (entry.by ? [entry.by] : []));
  const people = await identity.getUsersByIds([...new Set([payment.userId, ...staffIds])]);
  const named = new Map(people.map((person) => [person.id, person]));
  const customer = named.get(payment.userId);
  return {
    ...rowOf(payment, new Map(people.map((p) => [p.id, p.name])), order),
    provider: payment.provider,
    providerRef: payment.providerRef ?? null,
    providerPaymentRef: payment.providerPaymentRef ?? null,
    refundRef: payment.refundRef ?? null,
    refundedAt: payment.refundedAt?.toISOString() ?? null,
    failureReason: payment.failureReason ?? null,
    customer: customer ? { id: customer.id, name: customer.name, email: customer.email } : null,
    items: payment.items.map(({ name, quantity, priceMinor }) => ({ name, quantity, priceMinor })),
    order: order ? { id: order.id, orderNumber: order.orderNumber, status: order.status } : null,
    timeline: payment.history.map((entry) => ({
      event: entry.event,
      at: entry.at.toISOString(),
      by: entry.by ? (named.get(entry.by)?.name ?? 'Former staff') : null,
      note: entry.note ?? null,
    })),
    canCheck: payment.status === 'pending',
    canRetryRefund: payment.status === 'refund_pending',
  };
}

export function createPaymentAdminService(deps: PaymentAdminDeps): PaymentAdminService {
  const { payments, records, orders, identity, actions } = deps;

  async function load(id: string): Promise<PaymentRecord> {
    const payment = /^[a-f0-9]{24}$/i.test(id) ? await records.findById(id) : null;
    if (!payment) throw notFound();
    return payment;
  }

  return {
    async list({ status, q, cursor, limit }) {
      const anyOf = q ? await searchFor(deps, q) : undefined;
      const { items, nextCursor } = await payments.list({
        filter: { ...(status ? { status } : {}), ...(anyOf ? { anyOf } : {}) },
        ...(cursor ? { cursor } : {}),
        limit,
      });
      const found = await orders.findByPaymentIds(items.map((payment) => payment.id));
      const people = await identity.getUsersByIds([...new Set(items.map((p) => p.userId))]);
      const names = new Map(people.map((person) => [person.id, person.name]));
      const byPayment = new Map(found.map((order) => [order.paymentId, order]));
      return {
        items: items.map((payment) => rowOf(payment, names, byPayment.get(payment.id))),
        nextCursor,
        refundsDue: await payments.countRefundsDue(),
      };
    },

    get: async (id) => detailOf(deps, await load(id)),

    async checkNow(id, staffId) {
      await load(id);
      await actions.checkNow(id, staffId);
      return detailOf(deps, await load(id));
    },

    async retryRefund(id, staffId) {
      await load(id);
      await actions.retryRefund(id, staffId);
      return detailOf(deps, await load(id));
    },
  };
}
