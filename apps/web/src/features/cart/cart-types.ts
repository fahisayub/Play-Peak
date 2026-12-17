import type { CartProblem, DealStatus } from '@playpeak/shared';

export interface CartLineData {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  quantity: number;
  priceMinor: number;
  priceSeenMinor: number;
  /** Price times quantity, before any deal. */
  lineTotalMinor: number;
  /** What the bundle deal takes off this line. */
  discountMinor: number;
  /** Whether the line counts toward the bundle deal. */
  inDeal: boolean;
  stock: number;
  hasSmallParts: boolean;
  problems: CartProblem[];
}

export interface CartData {
  items: CartLineData[];
  subtotalMinor: number;
  discountMinor: number;
  /** What will be paid. */
  totalMinor: number;
  deals: DealStatus[];
  currency: string;
  canCheckout: boolean;
}
