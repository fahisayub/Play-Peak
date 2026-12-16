import mongoose from 'mongoose';
import { MONGODB_URI } from './e2e-env';

/** Runs one read or write against the end-to-end database, then lets go of the connection. */
export async function withDatabase<T>(work: (db: mongoose.mongo.Db) => Promise<T>): Promise<T> {
  const connection = await mongoose.createConnection(MONGODB_URI).asPromise();
  try {
    return await work(connection.db!);
  } finally {
    await connection.close();
  }
}

export const stockOf = (slug: string): Promise<number | undefined> =>
  withDatabase(async (db) => (await db.collection('products').findOne({ slug }))?.stock as number);

export const countOrders = (): Promise<number> =>
  withDatabase((db) => db.collection('orders').countDocuments());
