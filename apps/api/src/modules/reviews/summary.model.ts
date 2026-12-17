import { Schema, type Connection, type Types } from 'mongoose';
import { SUMMARY_ASPECT_IDS } from '@playpeak/shared';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions } from '../../platform/database/schema-options';

export interface SummaryDoc {
  productId: Types.ObjectId;
  text?: string;
  tags?: { aspect: string; value: string; mentions: number }[];
  reviewCount?: number;
  ratingCount?: number;
  sources?: string[];
  model?: string;
  generatedAt?: Date;
  hidden: boolean;
  hiddenBy?: Types.ObjectId;
  hiddenAt?: Date;
  lastAttemptAt?: Date;
  lastFailure?: string;
}

const tag = new Schema(
  {
    aspect: { type: String, enum: [...SUMMARY_ASPECT_IDS], required: true },
    value: { type: String, required: true },
    mentions: { type: Number, required: true },
  },
  { _id: false },
);

const schema = new Schema<SummaryDoc>(
  {
    productId: { type: Schema.Types.ObjectId, required: true },
    text: String,
    tags: [tag],
    reviewCount: Number,
    ratingCount: Number,
    sources: [String],
    model: String,
    generatedAt: Date,
    hidden: { type: Boolean, required: true, default: false },
    hiddenBy: Schema.Types.ObjectId,
    hiddenAt: Date,
    lastAttemptAt: Date,
    lastFailure: String,
  },
  baseSchemaOptions,
);

schema.index({ productId: 1 }, { unique: true });

export interface UsageDoc {
  /** A UTC day, `2026-12-17`. */
  day: string;
  calls: number;
}

const usageSchema = new Schema<UsageDoc>(
  { day: { type: String, required: true }, calls: { type: Number, required: true, default: 0 } },
  baseSchemaOptions,
);
usageSchema.index({ day: 1 }, { unique: true });

export const defineSummaryModel = (connection: Connection) =>
  registerModel<SummaryDoc>(connection, {
    name: 'ReviewSummary',
    schema,
    collection: 'review_summaries',
  });

export const defineUsageModel = (connection: Connection) =>
  registerModel<UsageDoc>(connection, {
    name: 'AiUsage',
    schema: usageSchema,
    collection: 'ai_usage',
  });
