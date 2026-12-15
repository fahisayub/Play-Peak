import { Schema, type Connection, type Types } from 'mongoose';
import { CART_LIMITS } from '@playpeak/shared';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions, minorMoney } from '../../platform/database/schema-options';

export interface CartLineDoc {
  productId: Types.ObjectId;
  quantity: number;
  priceSeenMinor: number;
}

export interface CartDoc {
  userId: Types.ObjectId;
  items: CartLineDoc[];
}

const lineSchema = new Schema<CartLineDoc>(
  {
    productId: { type: Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1, max: CART_LIMITS.quantity },
    priceSeenMinor: minorMoney,
  },
  { _id: false },
);

const schema = new Schema<CartDoc>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    items: {
      type: [lineSchema],
      validate: {
        validator: (items: CartLineDoc[]) =>
          items.length <= CART_LIMITS.lines &&
          new Set(items.map((line) => String(line.productId))).size === items.length,
        message: `A cart holds up to ${CART_LIMITS.lines} different products, one line each.`,
      },
    },
  },
  baseSchemaOptions,
);

schema.index({ userId: 1 }, { unique: true });

export const defineCartModel = (connection: Connection) =>
  registerModel<CartDoc>(connection, { name: 'Cart', schema, collection: 'carts' });
