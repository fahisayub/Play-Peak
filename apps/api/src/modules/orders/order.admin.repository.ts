import type { OrderStatus } from '@playpeak/shared';
import type { OrderRecord, OrderSummaryRecord } from './order.repository';

export interface AdminOrderRow extends OrderSummaryRecord {
  userId: string;
}

export interface AdminOrderRecord extends OrderRecord {
  paymentResult: { provider: string; providerRef?: string; outcome: string };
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
  /** Which of these products appear in any order, for delete-or-archive (ADM-2). */
  orderedProductIds(ids: readonly string[]): Promise<string[]>;
}
