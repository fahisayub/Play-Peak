import type { SchemaOptions } from 'mongoose';

/**
 * Options every collection shares (docs/DATA-MODEL.md §2): `createdAt` and `updatedAt` are set by Mongoose
 * and never by a client, unknown fields are dropped, and there is no hidden `__v`.
 */
export const baseSchemaOptions = {
  timestamps: true,
  versionKey: false,
  strict: true,
  minimize: false,
} satisfies SchemaOptions;

export const minorMoney = {
  type: Number,
  required: true,
  validate: { validator: Number.isSafeInteger, message: 'Money must be a whole number of paise.' },
} as const;
