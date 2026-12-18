import { Schema, type Connection, type Types } from 'mongoose';
import {
  BOX_AGE_MAX,
  BOX_AGE_MIN,
  PLAYERS_MAX,
  PLAYERS_MIN,
  PLAY_TIME_MAX,
  PLAY_TIME_MIN,
  PRODUCT_IMAGES,
  STAGE_AGES,
  TEXT_LIMITS,
  isValidGtin,
} from '@playpeak/shared';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions, minorMoney } from '../../platform/database/schema-options';

export interface ProductImage {
  key: string;
  alt: string;
  width?: number;
  height?: number;
}

/** Units reserved for one shopper while they pay. Counts only until `until`. */
export interface ProductHoldDoc {
  paymentId: Types.ObjectId;
  userId: Types.ObjectId;
  quantity: number;
  until: Date;
}

export interface ProductDoc {
  name: string;
  nameSearch: string;
  slug: string;
  description: string;
  brand: string;
  sku: string;
  gtin?: string;
  countryOfOrigin: string;
  categoryId: Types.ObjectId;
  boxAge: number;
  minAge: number;
  minPlayers: number;
  maxPlayers: number;
  playTimeMin: number;
  playTimeMax: number;
  priceMinor: number;
  currency: string;
  stock: number;
  /** Missing on products saved before reservations existed: read as none. */
  holds?: ProductHoldDoc[];
  images: ProductImage[];
  hasSmallParts: boolean;
  archived: boolean;
  version: number;
  updatedBy?: Types.ObjectId;
  ratingCount: number;
  ratingSum: number;
}

const int = (min: number, max: number) => ({
  type: Number,
  required: true,
  min,
  max,
  validate: { validator: Number.isInteger, message: '{PATH} must be a whole number.' },
});

const imageSchema = new Schema<ProductImage>(
  {
    key: { type: String, required: true, maxlength: 200 },
    alt: { type: String, required: true, maxlength: TEXT_LIMITS.imageAlt },
    width: Number,
    height: Number,
  },
  { _id: false },
);

const holdSchema = new Schema<ProductHoldDoc>(
  {
    paymentId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    quantity: { type: Number, required: true, min: 1 },
    until: { type: Date, required: true },
  },
  { _id: false },
);

const schema = new Schema<ProductDoc>(
  {
    name: { type: String, required: true, trim: true, maxlength: TEXT_LIMITS.productName },
    nameSearch: { type: String, required: true },
    slug: { type: String, required: true },
    description: { type: String, required: true, maxlength: TEXT_LIMITS.productDescription },
    brand: { type: String, required: true, trim: true, maxlength: TEXT_LIMITS.brand },
    sku: { type: String, required: true, trim: true, maxlength: TEXT_LIMITS.sku },
    gtin: {
      type: String,
      validate: {
        validator: (value: string) => isValidGtin(value),
        message: 'Not a valid barcode.',
      },
    },
    countryOfOrigin: { type: String, default: '', match: /^([A-Z]{2})?$/ },
    categoryId: { type: Schema.Types.ObjectId, required: true },
    boxAge: int(BOX_AGE_MIN, BOX_AGE_MAX),
    minAge: { type: Number, required: true, enum: [...STAGE_AGES] },
    minPlayers: int(PLAYERS_MIN, PLAYERS_MAX),
    maxPlayers: int(PLAYERS_MIN, PLAYERS_MAX),
    playTimeMin: int(PLAY_TIME_MIN, PLAY_TIME_MAX),
    playTimeMax: int(PLAY_TIME_MIN, PLAY_TIME_MAX),
    priceMinor: { ...minorMoney, min: 1 },
    currency: { type: String, required: true, default: 'INR' },
    stock: { ...int(0, Number.MAX_SAFE_INTEGER) },
    holds: { type: [holdSchema], default: [] },
    images: {
      type: [imageSchema],
      validate: {
        validator: (images: unknown[]) =>
          images.length >= PRODUCT_IMAGES.min && images.length <= PRODUCT_IMAGES.max,
        message: `A product needs ${PRODUCT_IMAGES.min} to ${PRODUCT_IMAGES.max} pictures.`,
      },
    },
    hasSmallParts: { type: Boolean, required: true },
    archived: { type: Boolean, default: false },
    version: { type: Number, default: 0 },
    updatedBy: Schema.Types.ObjectId,
    ratingCount: { type: Number, default: 0, min: 0 },
    ratingSum: { type: Number, default: 0, min: 0 },
  },
  baseSchemaOptions,
);

schema.pre('validate', function checkRanges() {
  if (this.minPlayers > this.maxPlayers)
    this.invalidate('maxPlayers', 'Most players below fewest.');
  if (this.playTimeMin > this.playTimeMax)
    this.invalidate('playTimeMax', 'Longest time below shortest.');
});

schema.index({ slug: 1 }, { unique: true });
schema.index({ sku: 1 }, { unique: true });
// Unique only when a barcode exists, so products without one do not collide.
schema.index({ gtin: 1 }, { unique: true, partialFilterExpression: { gtin: { $type: 'string' } } });
schema.index({ archived: 1, createdAt: -1, _id: -1 });
schema.index({ archived: 1, categoryId: 1, createdAt: -1, _id: -1 });
// Serves the age filter: closest minimum age first, then by name.
schema.index({ archived: 1, minAge: -1, name: 1, _id: 1 });
schema.index({ archived: 1, priceMinor: 1 });

export const defineProductModel = (connection: Connection) =>
  registerModel<ProductDoc>(connection, { name: 'Product', schema, collection: 'products' });
