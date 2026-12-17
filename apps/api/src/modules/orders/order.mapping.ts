import type { DealCopy, GiftStyleId } from '@playpeak/shared';
import type { OrderLineRecord, OrderPricing } from './order.repository';

/** The parts of a stored order these readers need, spelled out here so this file never imports the model. */
interface StoredLine {
  productId: { toString(): string };
  sku: string;
  name: string;
  priceMinor: number;
  quantity: number;
  discountMinor?: number;
}

interface StoredPricing {
  totalMinor: number;
  subtotalMinor?: number;
  discountMinor?: number;
  deals?: DealCopy[];
  giftWrap?: {
    style: GiftStyleId;
    label: string;
    priceMinor: number;
    message?: string | null;
  };
}

/** Order lines as stored. Orders made before the bundle deal have no discount fields, which read as none. */
export const toLineRecords = (items: readonly StoredLine[]): OrderLineRecord[] =>
  items.map((line) => ({
    productId: String(line.productId),
    sku: line.sku,
    name: line.name,
    priceMinor: line.priceMinor,
    quantity: line.quantity,
    discountMinor: line.discountMinor ?? 0,
  }));

/** What was charged, what a deal took off and any wrap. An order from before the deal was charged its subtotal. */
export const toPricingRecord = (doc: StoredPricing): OrderPricing => ({
  subtotalMinor: doc.subtotalMinor ?? doc.totalMinor,
  discountMinor: doc.discountMinor ?? 0,
  deals: (doc.deals ?? []).map((deal) => ({ ...deal })),
  giftWrap: doc.giftWrap
    ? {
        style: doc.giftWrap.style,
        label: doc.giftWrap.label,
        priceMinor: doc.giftWrap.priceMinor,
        message: doc.giftWrap.message ?? null,
      }
    : null,
});
