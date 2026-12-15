import type { CartProblem } from '@playpeak/shared';

export interface CartLineData {
  productId: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  quantity: number;
  priceMinor: number;
  priceSeenMinor: number;
  lineTotalMinor: number;
  stock: number;
  hasSmallParts: boolean;
  problems: CartProblem[];
}

export interface CartData {
  items: CartLineData[];
  totalMinor: number;
  currency: string;
  canCheckout: boolean;
}
