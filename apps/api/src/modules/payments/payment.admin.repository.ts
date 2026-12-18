import type { PaymentStatus } from '@playpeak/shared';
import type { PaymentRecord } from './payment.repository';

/** What the Payments page looks for. Every part that is given must match, except the "or" group. */
export interface AdminPaymentFilter {
  status?: PaymentStatus;
  /** A payment that matches any one of these: by id, by shopper, or by a provider's reference. */
  anyOf?: { paymentIds: string[]; userIds: string[]; refs: string[] };
}

export interface PaymentAdminRepository {
  /** Newest first. `cursor` is the id of the last row of the previous page. */
  list(input: {
    filter: AdminPaymentFilter;
    cursor?: string;
    limit: number;
  }): Promise<{ items: PaymentRecord[]; nextCursor: string | null }>;
  /** How many payments are waiting for money to be returned. */
  countRefundsDue(): Promise<number>;
}
