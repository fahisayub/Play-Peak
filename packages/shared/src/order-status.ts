export const ORDER_STATUSES = ['placed', 'packed', 'shipped', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** The one step an admin may take from each status. Delivered and cancelled end the road. */
export const NEXT_ORDER_STATUS: Readonly<Record<OrderStatus, OrderStatus | null>> = {
  placed: 'packed',
  packed: 'shipped',
  shipped: 'delivered',
  delivered: null,
  cancelled: null,
};

export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  return NEXT_ORDER_STATUS[status];
}

/** A shopper may cancel only while the order is still placed. */
export function canCancelOrder(status: OrderStatus): boolean {
  return status === 'placed';
}

/** Staff may cancel and refund while the order has not left the shop (spec 007, Q121). */
export function canCancelAndRefund(status: OrderStatus): boolean {
  return status === 'placed' || status === 'packed';
}

export const PAYMENT_STATUSES = [
  'pending',
  'completed',
  'failed',
  'refund_pending',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** A payment's status in the words staff read. */
export const PAYMENT_STATUS_WORDS: Readonly<Record<PaymentStatus, string>> = {
  pending: 'Waiting',
  completed: 'Paid',
  failed: 'Not completed',
  refund_pending: 'Refund due',
  refunded: 'Refunded',
};

export const REVIEW_STATUSES = ['pending', 'published', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
