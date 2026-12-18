import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { UPLOAD, VENDOR_TIMEOUT_MS } from '@playpeak/shared';
import { isAllowedUpload, newImageKey } from '../../image-keys';
import type { ImageStorage } from '../../storage.port';

export interface S3StorageOptions {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** The public address of the bucket, with no trailing slash. */
  publicUrl: string;
}

const isMissing = (error: unknown): boolean =>
  error instanceof S3ServiceException &&
  (error.$metadata.httpStatusCode === 404 ||
    error.name === 'NotFound' ||
    error.name === 'NoSuchKey');

function createClient(options: S3StorageOptions): S3Client {
  return new S3Client({
    endpoint: options.endpoint,
    region: options.region,
    credentials: { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey },
    requestChecksumCalculation: 'WHEN_REQUIRED',
    requestHandler: { requestTimeout: VENDOR_TIMEOUT_MS },
  });
}

/** A signed upload address that fixes the file type and size, so the browser cannot send a different file. */
async function uploadTicket(
  s3: S3Client,
  bucket: string,
  input: { contentType: string; size: number },
) {
  if (!isAllowedUpload(input.contentType, input.size)) {
    throw new Error('That picture type or size is not allowed.');
  }
  const key = newImageKey(input.contentType);
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: input.contentType,
    ContentLength: input.size,
  });
  const url = await getSignedUrl(s3, command, {
    expiresIn: UPLOAD.urlValidSeconds,
    signableHeaders: new Set(['content-type', 'content-length']),
  });
  return {
    key,
    url,
    headers: { 'Content-Type': input.contentType, 'Content-Length': String(input.size) },
    expiresInSeconds: UPLOAD.urlValidSeconds,
  };
}

/** Works with Cloudflare R2 and any S3-compatible service (docs/SETUP.md). */
export function createS3Storage(options: S3StorageOptions, client?: S3Client): ImageStorage {
  const s3 = client ?? createClient(options);
  const Bucket = options.bucket;

  return {
    createUploadUrl: (input) => uploadTicket(s3, Bucket, input),
    publicUrl: (key) => `${options.publicUrl}/${key}`,
    async stat(key) {
      try {
        const head = await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
        return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? '' };
      } catch (error) {
        if (isMissing(error)) return null;
        throw error;
      }
    },
    async readStart(key, bytes) {
      const result = await s3.send(
        new GetObjectCommand({ Bucket, Key: key, Range: `bytes=0-${bytes - 1}` }),
      );
      return Buffer.from((await result.Body?.transformToByteArray()) ?? []);
    },
    async put(key, body, contentType) {
      await s3.send(
        new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }),
      );
    },
    async delete(key) {
      await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
    },
  };
}
