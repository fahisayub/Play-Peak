import type { Types } from 'mongoose';
import type { PaymentDoc } from './payment.model';
import type { PaymentHistoryEntry, PaymentRecord } from './payment.repository';

export type PaymentRow = PaymentDoc & { _id: Types.ObjectId; createdAt: Date };

/** Payments made before gift wrap, or without it, have no wrap. */
const toGiftWrap = (wrap: PaymentDoc['giftWrap']): PaymentRecord['giftWrap'] =>
  wrap
    ? {
        style: wrap.style,
        label: wrap.label,
        priceMinor: wrap.priceMinor,
        message: wrap.message ?? null,
      }
    : null;

const toLines = (items: PaymentDoc['items']): PaymentRecord['items'] =>
  items.map((line) => ({
    productId: String(line.productId),
    sku: line.sku,
    name: line.name,
    priceMinor: line.priceMinor,
    quantity: line.quantity,
    discountMinor: line.discountMinor ?? 0,
  }));

const toHistory = (history: PaymentDoc['history']): PaymentHistoryEntry[] =>
  (history ?? []).map(({ event, at, by, note }) => ({
    event,
    at,
    ...(by ? { by: String(by) } : {}),
    ...(note ? { note } : {}),
  }));

const toAddress = (address: PaymentDoc['address']): PaymentRecord['address'] => ({
  name: address.name,
  phone: address.phone,
  line: address.line,
  city: address.city,
  state: address.state,
  pin: address.pin,
  country: address.country,
});

/** The fields that are simply absent until something happens to the payment. */
function progressOf(doc: PaymentRow) {
  return {
    ...(doc.providerRef ? { providerRef: doc.providerRef } : {}),
    ...(doc.providerPaymentRef ? { providerPaymentRef: doc.providerPaymentRef } : {}),
    ...(doc.method ? { method: doc.method } : {}),
    ...(doc.failureReason ? { failureReason: doc.failureReason } : {}),
    ...(doc.refundRef ? { refundRef: doc.refundRef } : {}),
    ...(doc.refundReason ? { refundReason: doc.refundReason } : {}),
    ...(doc.refundedAt ? { refundedAt: doc.refundedAt } : {}),
  };
}

export function toPaymentRecord(doc: PaymentRow): PaymentRecord {
  return {
    id: String(doc._id),
    userId: String(doc.userId),
    provider: doc.provider,
    amountMinor: doc.amountMinor,
    subtotalMinor: doc.subtotalMinor ?? doc.amountMinor,
    discountMinor: doc.discountMinor ?? 0,
    deals: (doc.deals ?? []).map((deal) => ({ ...deal })),
    giftWrap: toGiftWrap(doc.giftWrap),
    currency: doc.currency,
    status: doc.status,
    items: toLines(doc.items),
    address: toAddress(doc.address),
    idempotencyKey: doc.idempotencyKey,
    history: toHistory(doc.history),
    createdAt: doc.createdAt,
    ...progressOf(doc),
  };
}
