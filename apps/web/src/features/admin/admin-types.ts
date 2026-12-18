import type {
  OrderStatus,
  PaymentStatus,
  ReviewStatus,
  ReviewSummaryView,
  UserRole,
} from '@playpeak/shared';
import type { OrderData, OrderSummaryData } from '@/features/orders/order-types';

export interface AdminCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  productCount: number;
}

export interface AdminOrderRow extends OrderSummaryData {
  customerName: string;
}

export interface AdminOrder extends OrderData {
  customer: { id: string; name: string; email: string } | null;
  payment: {
    provider: string;
    providerRef?: string;
    method?: string;
    outcome: string;
    paymentId: string;
    providerPaymentRef: string | null;
    status: PaymentStatus | null;
    refundedAt: string | null;
  };
  /** The one status the order may move to, or null when it is final. */
  nextStatus: OrderStatus | null;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  disabled: boolean;
}

export interface AdminReview {
  id: string;
  productId: string;
  productName: string;
  rating: number;
  title?: string;
  body?: string;
  authorName: string;
  createdAt: string;
  status: ReviewStatus;
  version: number;
}

/** A "Customers say" summary as the team sees it (spec 005). */
export interface AdminSummary {
  productId: string;
  productName: string;
  summary: ReviewSummaryView | null;
  model: string | null;
  hidden: boolean;
  /** False when a review it used was removed or edited, so it is not shown until rewritten. */
  stillValid: boolean;
  lastAttemptAt: string | null;
  lastFailure: string | null;
}

/** A person with a staff role, as the Team screen shows them. */
export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface RoleChange {
  id: string;
  /** Null when the command made the change. */
  actor: { id: string; name: string } | null;
  via: 'screen' | 'command';
  target: { id: string; name: string };
  from: UserRole;
  to: UserRole;
  at: string;
}

export interface AdminPaymentRow {
  id: string;
  createdAt: string;
  customerName: string;
  amountMinor: number;
  currency: string;
  method: string | null;
  status: PaymentStatus;
  order: { id: string; orderNumber: string } | null;
}

export interface AdminPayment extends AdminPaymentRow {
  provider: string;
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
