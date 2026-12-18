import { Schema, type Connection, type Types } from 'mongoose';
import {
  PAYMENT_STATUSES,
  type DealCopy,
  type GiftStyleId,
  type PaymentStatus,
} from '@playpeak/shared';
import type { PaymentMethod } from '../../platform/payments/payment.port';
import type { PaymentHistoryEntry, RefundReason } from './payment.repository';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions, minorMoney } from '../../platform/database/schema-options';

/** Copies kept on the payment so the order can be created from it later, even after a product changes. */
export interface PaymentLineDoc {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  priceMinor: number;
  quantity: number;
  discountMinor?: number;
}

export interface PaymentAddressDoc {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
  country: string;
}

export interface GiftWrapDoc {
  style: GiftStyleId;
  label: string;
  priceMinor: number;
  message?: string | null;
}

export interface PaymentHistoryDoc {
  event: PaymentHistoryEntry['event'];
  at: Date;
  by?: Types.ObjectId;
  note?: string;
}

export interface PaymentDoc {
  userId: Types.ObjectId;
  provider: string;
  providerRef?: string;
  /** The provider's id of the successful charge. */
  providerPaymentRef?: string;
  method?: PaymentMethod;
  /** When the provider was last asked about this payment. */
  checkedAt?: Date;
  refundRef?: string;
  refundReason?: RefundReason;
  refundedAt?: Date;
  /** Missing on payments made before the timeline existed. */
  history?: PaymentHistoryDoc[];
  amountMinor: number;
  /** Missing on payments made before the bundle deal: read as the amount paid. */
  subtotalMinor?: number;
  discountMinor?: number;
  deals?: DealCopy[];
  /** Missing when no wrap was chosen. */
  giftWrap?: GiftWrapDoc;
  currency: string;
  status: PaymentStatus;
  items: PaymentLineDoc[];
  address: PaymentAddressDoc;
  idempotencyKey: string;
  /** Our own wording only: never a vendor payload or card data. */
  failureReason?: string;
}

const lineSchema = new Schema<PaymentLineDoc>(
  {
    productId: { type: Schema.Types.ObjectId, required: true },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    priceMinor: minorMoney,
    quantity: { type: Number, required: true, min: 1 },
    discountMinor: { ...minorMoney, required: false, default: 0 },
  },
  { _id: false },
);

const dealSchema = new Schema<DealCopy>(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
    percentOff: { type: Number, required: true, min: 0, max: 100 },
    amountMinor: minorMoney,
  },
  { _id: false },
);

const giftWrapSchema = new Schema<GiftWrapDoc>(
  {
    style: { type: String, required: true },
    label: { type: String, required: true },
    priceMinor: minorMoney,
    message: { type: String, maxlength: 1200 },
  },
  { _id: false },
);

const addressSchema = new Schema<PaymentAddressDoc>(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    line: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    pin: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false },
);

const historySchema = new Schema<PaymentHistoryDoc>(
  {
    event: { type: String, required: true },
    at: { type: Date, required: true },
    by: Schema.Types.ObjectId,
    note: { type: String, maxlength: 500 },
  },
  { _id: false },
);

const schema = new Schema<PaymentDoc>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    provider: { type: String, required: true },
    providerRef: String,
    providerPaymentRef: String,
    method: String,
    checkedAt: Date,
    refundRef: String,
    refundReason: String,
    refundedAt: Date,
    history: { type: [historySchema], default: [] },
    amountMinor: { ...minorMoney, min: 1 },
    subtotalMinor: { ...minorMoney, required: false },
    discountMinor: { ...minorMoney, required: false, default: 0 },
    deals: { type: [dealSchema], default: [] },
    giftWrap: { type: giftWrapSchema, required: false },
    currency: { type: String, required: true },
    status: { type: String, enum: [...PAYMENT_STATUSES], required: true, default: 'pending' },
    items: { type: [lineSchema], required: true },
    address: { type: addressSchema, required: true },
    idempotencyKey: { type: String, required: true },
    failureReason: { type: String, maxlength: 200 },
  },
  baseSchemaOptions,
);

schema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
schema.index(
  { provider: 1, providerRef: 1 },
  { unique: true, partialFilterExpression: { providerRef: { $type: 'string' } } },
);

schema.index(
  { provider: 1, providerPaymentRef: 1 },
  { unique: true, partialFilterExpression: { providerPaymentRef: { $type: 'string' } } },
);
schema.index({ status: 1, createdAt: 1 });
// One open payment per shopper, enforced by the database (spec 007, RZP-8).
schema.index({ userId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });

export const definePaymentModel = (connection: Connection) =>
  registerModel<PaymentDoc>(connection, { name: 'Payment', schema, collection: 'payments' });
