import { randomUUID } from 'node:crypto';
import { UPLOAD } from '@playpeak/shared';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
const KEY_PATTERN = /^products\/[\w-]+\.(jpg|png|webp)$/;

export function isAllowedUpload(contentType: string, size: number): boolean {
  return (
    (UPLOAD.contentTypes as readonly string[]).includes(contentType) &&
    size > 0 &&
    size <= UPLOAD.maxBytes
  );
}

/** A new random key per upload, so a replaced picture never serves an old cached copy. */
export function newImageKey(contentType: string): string {
  return `products/${randomUUID()}.${EXTENSIONS[contentType]}`;
}

export const isImageKey = (key: string): boolean => KEY_PATTERN.test(key);
