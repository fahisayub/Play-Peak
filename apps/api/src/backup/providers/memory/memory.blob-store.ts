import type { BlobStore } from '../../blob-store.port';

/** For tests. */
export function createMemoryBlobStore(): BlobStore & { files: Map<string, Buffer> } {
  const files = new Map<string, Buffer>();
  return {
    files,
    async put(key, body) {
      files.set(key, Buffer.from(body));
    },
    async get(key) {
      return files.get(key) ?? null;
    },
    async list(prefix) {
      return [...files.keys()].filter((key) => key.startsWith(prefix));
    },
    async delete(key) {
      files.delete(key);
    },
  };
}
