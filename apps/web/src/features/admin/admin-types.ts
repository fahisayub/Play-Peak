import type { OrderStatus, ReviewStatus } from '@playpeak/shared';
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
  payment: { provider: string; providerRef?: string; outcome: string };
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
