import { INDIAN_STATES, TEXT_LIMITS } from '@playpeak/shared';
import { Schema, type Connection, type Types } from 'mongoose';
import { registerModel } from '../../platform/database/register-model';
import { baseSchemaOptions } from '../../platform/database/schema-options';

export interface AddressDoc {
  userId: Types.ObjectId;
  name: string;
  phone: string;
  line: string;
  city: string;
  state: string;
  pin: string;
  country: string;
}

const schema = new Schema<AddressDoc>(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true, trim: true, maxlength: TEXT_LIMITS.addressName },
    phone: { type: String, required: true, match: /^\+91\d{10}$/ },
    line: { type: String, required: true, trim: true, maxlength: TEXT_LIMITS.addressLine },
    city: { type: String, required: true, trim: true, maxlength: TEXT_LIMITS.city },
    state: { type: String, required: true, enum: [...INDIAN_STATES] },
    pin: { type: String, required: true, match: /^\d{6}$/ },
    country: { type: String, required: true, default: 'IN' },
  },
  baseSchemaOptions,
);

schema.index({ userId: 1 });

export const defineAddressModel = (connection: Connection) =>
  registerModel<AddressDoc>(connection, { name: 'Address', schema, collection: 'addresses' });
