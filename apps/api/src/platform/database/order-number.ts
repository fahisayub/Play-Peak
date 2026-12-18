import { Schema, type Connection } from 'mongoose';
import { registerModel } from './register-model';
import { baseSchemaOptions } from './schema-options';

interface CounterDoc {
  name: string;
  value: number;
}

const ORDER_COUNTER = 'orderNumber';
const NUMBER_DIGITS = 6;

const schema = new Schema<CounterDoc>(
  { name: { type: String, required: true }, value: { type: Number, required: true, default: 0 } },
  baseSchemaOptions,
);
schema.index({ name: 1 }, { unique: true });

const defineCounterModel = (connection: Connection) =>
  registerModel<CounterDoc>(connection, { name: 'Counter', schema, collection: 'counters' });

/** `PP-000042`. Gaps are fine: a number taken for an order that never happens is simply skipped. */
export const formatOrderNumber = (value: number): string =>
  `PP-${String(value).padStart(NUMBER_DIGITS, '0')}`;

/**
 * Takes the next order number. Called before the checkout transaction, never inside it, so two
 * buyers never wait on or conflict over the counter (docs/DATA-MODEL.md §1).
 */
export async function nextOrderNumber(connection: Connection): Promise<string> {
  const counter = await defineCounterModel(connection)
    .findOneAndUpdate(
      { name: ORDER_COUNTER },
      { $inc: { value: 1 } },
      { upsert: true, returnDocument: 'after', lean: true },
    )
    .exec();
  if (!counter) throw new Error('The order counter could not be read.');
  return formatOrderNumber(counter.value);
}
