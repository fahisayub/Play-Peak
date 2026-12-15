import { Schema, type Connection, type Types } from 'mongoose';
import { REVIEW_STATUSES, TEXT_LIMITS, type ReviewStatus } from '@playpeak/shared';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions } from '../../platform/database/schema-options';

export interface ReviewDoc {
  productId: Types.ObjectId;
  userId: Types.ObjectId;
  orderId: Types.ObjectId;
  rating: number;
  title?: string;
  body?: string;
  authorName: string;
  status: ReviewStatus;
  version: number;
  moderatedBy?: Types.ObjectId;
  moderatedAt?: Date;
}

const schema = new Schema<ReviewDoc>(
  {
    productId: { type: Schema.Types.ObjectId, required: true },
    userId: { type: Schema.Types.ObjectId, required: true },
    orderId: { type: Schema.Types.ObjectId, required: true },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number.' },
    },
    title: { type: String, trim: true, maxlength: TEXT_LIMITS.reviewTitle },
    body: { type: String, trim: true, maxlength: TEXT_LIMITS.reviewBody },
    authorName: { type: String, required: true, maxlength: TEXT_LIMITS.userName },
    status: { type: String, enum: [...REVIEW_STATUSES], required: true, default: 'pending' },
    version: { type: Number, default: 0 },
    moderatedBy: Schema.Types.ObjectId,
    moderatedAt: Date,
  },
  baseSchemaOptions,
);

schema.index({ productId: 1, userId: 1 }, { unique: true });
schema.index({ productId: 1, status: 1, createdAt: -1, _id: -1 });
schema.index({ status: 1, createdAt: -1, _id: -1 });
schema.index({ userId: 1 });

export const defineReviewModel = (connection: Connection) =>
  registerModel<ReviewDoc>(connection, { name: 'Review', schema, collection: 'reviews' });
