import mongoose, { type ClientSession, type Connection } from 'mongoose';
import { QUERY_TIMEOUT_MS } from '@playpeak/shared';
import type { Database, TransactionHandle } from './database.port';

const PING_TIMEOUT_MS = 2_000;
const TRANSACTION_TIMEOUT_MS = 10_000;

/**
 * Turns a transaction handle back into the driver's session. Used only by Mongo repositories.
 * @public Repositories that write inside a transaction arrive with the checkout in Phase 4.
 */
export function sessionOf(tx?: TransactionHandle): ClientSession | undefined {
  return tx as unknown as ClientSession | undefined;
}

export interface MongoDatabase extends Database {
  /** The shared connection, for the sign-in adapter that needs the same client (Better Auth). */
  connection: Connection;
}

export async function connectDatabase(uri: string): Promise<MongoDatabase> {
  const connection = await mongoose
    .createConnection(uri, {
      serverSelectionTimeoutMS: QUERY_TIMEOUT_MS,
      socketTimeoutMS: QUERY_TIMEOUT_MS * 6,
      autoIndex: true,
    })
    .asPromise();

  return {
    connection,
    async isHealthy() {
      try {
        const ping = connection.db?.admin().ping();
        const timeout = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('ping timed out')), PING_TIMEOUT_MS).unref(),
        );
        await Promise.race([ping, timeout]);
        return true;
      } catch {
        return false;
      }
    },
    async runInTransaction(work) {
      const session = await connection.startSession();
      try {
        // withTransaction retries the whole function on a transient error such as a write conflict.
        return (await session.withTransaction(() => work(session as unknown as TransactionHandle), {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority' },
          maxCommitTimeMS: QUERY_TIMEOUT_MS,
          timeoutMS: TRANSACTION_TIMEOUT_MS,
        } as never)) as Awaited<ReturnType<typeof work>>;
      } finally {
        await session.endSession();
      }
    },
    close: () => connection.close(),
  };
}
