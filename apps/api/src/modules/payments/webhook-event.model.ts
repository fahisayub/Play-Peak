import { Schema, type Connection, type Types } from 'mongoose';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions } from '../../platform/database/schema-options';

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

export interface WebhookEventDoc {
  provider: string;
  eventId: string;
  paymentId?: Types.ObjectId;
  processedAt: Date;
}

const schema = new Schema<WebhookEventDoc>(
  {
    provider: { type: String, required: true },
    eventId: { type: String, required: true },
    paymentId: Schema.Types.ObjectId,
    processedAt: { type: Date, required: true },
  },
  baseSchemaOptions,
);

schema.index({ provider: 1, eventId: 1 }, { unique: true });
// MongoDB removes the record 30 days after it was processed.
schema.index({ processedAt: 1 }, { expireAfterSeconds: THIRTY_DAYS_SECONDS });

export const defineWebhookEventModel = (connection: Connection) =>
  registerModel<WebhookEventDoc>(connection, {
    name: 'WebhookEvent',
    schema,
    collection: 'webhookEvents',
  });
