import type { OrderStatus } from '@playpeak/shared';
import type { TransactionHandle } from '../../platform/database/database.port';
import type { OrderRecord, OrderSummaryRecord } from './order.repository';

export interface AdminOrderRow extends OrderSummaryRecord {
  userId: string;
}

export interface AdminOrderRecord extends OrderRecord {
  paymentResult: { provider: string; providerRef?: string; method?: string; outcome: string };
}

/** Which order a payment made, for the Payments page. */
export interface OrderOfPayment {
  id: string;
  paymentId: string;
  orderNumber: string;
  status: OrderStatus;
}

export interface AdminOrderRepository {
  /** Newest first. `cursor` is the id of the last row of the previous page. */
  list(input: {
    status?: OrderStatus;
    cursor?: string;
    limit: number;
  }): Promise<{ items: AdminOrderRow[]; nextCursor: string | null }>;
  /** Any customer's order. A malformed id is simply not found. */
  findById(id: string): Promise<AdminOrderRecord | null>;
  /** Moves the order only if it is still in `from`, so two admins cannot both move it. Returns it, or null. */
  advance(move: {
    id: string;
    from: OrderStatus;
    to: OrderStatus;
    at: Date;
  }): Promise<AdminOrderRecord | null>;
  findByPaymentIds(paymentIds: readonly string[]): Promise<OrderOfPayment[]>;
  findByOrderNumber(orderNumber: string): Promise<OrderOfPayment | null>;
  /**
   * Cancels the order if it is still Placed or Packed, inside the caller's transaction, so two staff, or staff
   * and the shopper, cannot both cancel it. Returns the order, or null when it had already moved on.
   */
  cancelOpen(
    input: { id: string; at: Date },
    tx: TransactionHandle,
  ): Promise<AdminOrderRecord | null>;
  /** Which of these products appear in any order, for delete-or-archive (ADM-2). */
  orderedProductIds(ids: readonly string[]): Promise<string[]>;
}
