import { UPLOAD } from '@playpeak/shared';
import { isAllowedUpload, isImageKey, newImageKey } from '../../image-keys';
import type { ImageStorage, StoredObject } from '../../storage.port';

export interface MemoryStorage extends ImageStorage {
  files: Map<string, { body: Buffer; contentType: string }>;
}

/** Keeps files in memory: used by tests and by development when no storage is set up. */
export function createMemoryStorage(baseUrl = 'http://localhost:4000/test-images'): MemoryStorage {
  const files: MemoryStorage['files'] = new Map();
  return {
    files,
    async createUploadUrl({ contentType, size }) {
      if (!isAllowedUpload(contentType, size))
        throw new Error('That picture type or size is not allowed.');
      const key = newImageKey(contentType);
      return {
        key,
        url: `${baseUrl}/${key}`,
        headers: { 'Content-Type': contentType, 'Content-Length': String(size) },
        expiresInSeconds: UPLOAD.urlValidSeconds,
      };
    },
    publicUrl: (key) => `${baseUrl}/${key}`,
    async stat(key): Promise<StoredObject | null> {
      const file = files.get(key);
      return file ? { size: file.body.length, contentType: file.contentType } : null;
    },
    async readStart(key, bytes) {
      const file = files.get(key);
      if (!file) throw new Error('That file is not there.');
      return file.body.subarray(0, bytes);
    },
    async put(key, body, contentType) {
      if (!isImageKey(key)) throw new Error('That is not an image key.');
      files.set(key, { body, contentType });
    },
    async delete(key) {
      files.delete(key);
    },
  };
}
