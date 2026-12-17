import { Schema, type Connection, type Types } from 'mongoose';
import {
  ORDER_STATUSES,
  type DealCopy,
  type GiftStyleId,
  type OrderStatus,
} from '@playpeak/shared';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions, minorMoney } from '../../platform/database/schema-options';

export interface OrderLineDoc {
  productId: Types.ObjectId;
  sku: string;
  name: string;
  priceMinor: number;
  quantity: number;
  discountMinor?: number;
}

export interface OrderAddressDoc {
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
  country: string;
}

export interface StatusChangeDoc {
  status: OrderStatus;
  at: Date;
  by?: Types.ObjectId;
}

export interface GiftWrapDoc {
  style: GiftStyleId;
  label: string;
  priceMinor: number;
  message?: string | null;
}

export interface OrderDoc {
  orderNumber: string;
  userId: Types.ObjectId;
  items: OrderLineDoc[];
  /** What was paid. Orders made before the bundle deal have no subtotal, discount or deals: they read as none. */
  totalMinor: number;
  subtotalMinor?: number;
  discountMinor?: number;
  deals?: DealCopy[];
  /** Missing when no wrap was chosen, and on orders made before gift wrap. */
  giftWrap?: GiftWrapDoc;
  currency: string;
  address: OrderAddressDoc;
  status: OrderStatus;
  statusHistory: StatusChangeDoc[];
  paymentId: Types.ObjectId;
  paymentResult: { provider: string; providerRef?: string; method?: string; outcome: string };
  idempotencyKey: string;
}

/** Orders hold copies of names, prices and the address, so later edits never change history. */
const lineSchema = new Schema<OrderLineDoc>(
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

const addressSchema = new Schema<OrderAddressDoc>(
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

const historySchema = new Schema<StatusChangeDoc>(
  {
    status: { type: String, enum: [...ORDER_STATUSES], required: true },
    at: { type: Date, required: true },
    by: Schema.Types.ObjectId,
  },
  { _id: false },
);

const schema = new Schema<OrderDoc>(
  {
    orderNumber: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    items: { type: [lineSchema], validate: (items: unknown[]) => items.length > 0 },
    totalMinor: { ...minorMoney, min: 1 },
    subtotalMinor: { ...minorMoney, required: false },
    discountMinor: { ...minorMoney, required: false, default: 0 },
    deals: { type: [dealSchema], default: [] },
    giftWrap: { type: giftWrapSchema, required: false },
    currency: { type: String, required: true },
    address: { type: addressSchema, required: true },
    status: { type: String, enum: [...ORDER_STATUSES], required: true, default: 'placed' },
    statusHistory: [historySchema],
    paymentId: { type: Schema.Types.ObjectId, required: true },
    paymentResult: {
      provider: { type: String, required: true },
      providerRef: String,
      method: String,
      outcome: { type: String, required: true },
    },
    idempotencyKey: { type: String, required: true },
  },
  baseSchemaOptions,
);

schema.index({ orderNumber: 1 }, { unique: true });
schema.index({ paymentId: 1 }, { unique: true });
schema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1, _id: -1 });
schema.index({ status: 1, createdAt: -1, _id: -1 });
schema.index({ createdAt: -1, _id: -1 });

export const defineOrderModel = (connection: Connection) =>
  registerModel<OrderDoc>(connection, { name: 'Order', schema, collection: 'orders' });
