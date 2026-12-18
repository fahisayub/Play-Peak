import { resolve } from 'node:path';
import type { ApiSettings } from '../../config/settings';
import { createLocalStorage } from './providers/local/local.storage';
import { createS3Storage } from './providers/s3/s3.storage';
import type { ImageStorage } from './storage.port';

/** The folder and address the development adapter uses. */
export const LOCAL_IMAGES_ROUTE = '/dev-images';
export const localImagesDirectory = (): string =>
  resolve(import.meta.dirname, '../../../.data/images');

export interface ChosenStorage {
  storage: ImageStorage;
  /** `local` means files are on this computer and the API must serve them (development only). */
  kind: 's3' | 'local';
}

/**
 * Storage is chosen by settings: with all five `S3_*` values it is an S3-compatible bucket (Cloudflare R2),
 * otherwise development uses the local disk, and production refuses to start without a bucket.
 */
export function chooseStorage(settings: ApiSettings): ChosenStorage {
  const { S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_URL } =
    settings;
  if (S3_ENDPOINT && S3_BUCKET && S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY && S3_PUBLIC_URL) {
    const storage = createS3Storage({
      endpoint: S3_ENDPOINT,
      region: settings.S3_REGION,
      bucket: S3_BUCKET,
      accessKeyId: S3_ACCESS_KEY_ID,
      secretAccessKey: S3_SECRET_ACCESS_KEY,
      publicUrl: S3_PUBLIC_URL.replace(/\/$/, ''),
    });
    return { storage, kind: 's3' };
  }
  if (settings.NODE_ENV === 'production') {
    throw new Error('Image storage is not set up: fill in the S3_* settings (docs/SETUP.md).');
  }
  const storage = createLocalStorage({
    directory: localImagesDirectory(),
    publicBase: `http://localhost:${settings.PORT}${LOCAL_IMAGES_ROUTE}`,
  });
  return { storage, kind: 'local' };
}
