import { mkdir, open, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { UPLOAD } from '@playpeak/shared';
import { isAllowedUpload, isImageKey, newImageKey } from '../../image-keys';
import type { ImageStorage } from '../../storage.port';

export interface LocalStorageOptions {
  /** Folder that holds the files. Git ignores it. */
  directory: string;
  /** Address the API serves the folder from, with no trailing slash, for example `http://localhost:4000/dev-images`. */
  publicBase: string;
}

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

/**
 * Keeps files on the developer's disk so the shop runs end to end with no storage account. It is
 * never used in production (see `chooseStorage`). The API serves the folder and accepts the upload.
 */
export function createLocalStorage({ directory, publicBase }: LocalStorageOptions): ImageStorage {
  const root = resolve(directory);
  const pathOf = (key: string): string => {
    if (!isImageKey(key)) throw new Error('That is not an image key.');
    return join(root, key);
  };

  return {
    async createUploadUrl({ contentType, size }) {
      if (!isAllowedUpload(contentType, size))
        throw new Error('That picture type or size is not allowed.');
      const key = newImageKey(contentType);
      return {
        key,
        url: `${publicBase}/${key}`,
        headers: { 'Content-Type': contentType, 'Content-Length': String(size) },
        expiresInSeconds: UPLOAD.urlValidSeconds,
      };
    },
    publicUrl: (key) => `${publicBase}/${key}`,
    async stat(key) {
      try {
        const info = await stat(pathOf(key));
        return { size: info.size, contentType: CONTENT_TYPES[key.split('.').pop() ?? ''] ?? '' };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    },
    async readStart(key, bytes) {
      const handle = await open(pathOf(key), 'r');
      try {
        const { buffer, bytesRead } = await handle.read(Buffer.alloc(bytes), 0, bytes, 0);
        return buffer.subarray(0, bytesRead);
      } finally {
        await handle.close();
      }
    },
    async put(key, body) {
      const file = pathOf(key);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, body);
    },
    async delete(key) {
      await rm(pathOf(key), { force: true });
    },
  };
}
