import type { Connection, Model, Schema } from 'mongoose';

/** Registers a model on one connection, once, with its type kept (a second call returns the first). */
export function registerModel<T>(
  connection: Connection,
  model: { name: string; schema: Schema<T>; collection: string },
): Model<T> {
  const existing = connection.models[model.name] as Model<T> | undefined;
  return existing ?? connection.model<T>(model.name, model.schema, model.collection);
}
