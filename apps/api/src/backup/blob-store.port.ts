/** Where backups are kept: a private bucket, separate from the product pictures (docs/OPERATIONS.md section 5). */
export interface BlobStore {
  put(key: string, body: Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  /** Every key that starts with the prefix, in no particular order. */
  list(prefix: string): Promise<string[]>;
  delete(key: string): Promise<void>;
}
