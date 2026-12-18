declare const transactionBrand: unique symbol;

/**
 * Passed to repositories so their writes join one transaction. Only the database adapter knows what is inside.
 * @public
 */
export type TransactionHandle = { readonly [transactionBrand]: true };

export interface Database {
  /** True when the database answers a ping within two seconds. */
  isHealthy(): Promise<boolean>;
  /**
   * Runs `work` in one transaction and runs it again when MongoDB reports a write conflict between
   * two buyers. Everything inside must therefore be safe to run twice (docs/ARCHITECTURE.md §6).
   */
  runInTransaction<T>(work: (tx: TransactionHandle) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
