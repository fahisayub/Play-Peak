import { S3Client, type S3ClientConfig, S3ServiceException } from '@aws-sdk/client-s3';
import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll } from 'vitest';
import { isImageKey } from './image-keys';
import { createLocalStorage } from './providers/local/local.storage';
import { chooseStorage } from './storage.choice';
import { testSettings } from '../../../test/test-settings';
import { createMemoryStorage } from './providers/memory/memory.storage';
import { createS3Storage } from './providers/s3/s3.storage';
import { imageStorageContract } from './storage.contract';

const options = {
  endpoint: 'https://example-account.r2.cloudflarestorage.com',
  region: 'auto',
  bucket: 'playpeak-test',
  accessKeyId: 'test-access-key',
  secretAccessKey: 'test-secret-key',
  publicUrl: 'https://images.example.test',
};

/** A stand-in S3 that keeps objects in memory, so the real adapter code runs without the network. */
function fakeS3Client(): S3Client {
  const objects = new Map<string, { body: Buffer; type: string }>();
  const client = new S3Client({
    endpoint: options.endpoint,
    region: options.region,
    credentials: { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey },
  } satisfies S3ClientConfig);
  client.send = (async (command: {
    constructor: { name: string };
    input: Record<string, unknown>;
  }) => {
    const { Key, Body, ContentType, Range } = command.input as {
      Key: string;
      Body?: Buffer;
      ContentType?: string;
      Range?: string;
    };
    const name = command.constructor.name;
    if (name === 'PutObjectCommand')
      objects.set(Key, { body: Body as Buffer, type: ContentType ?? '' });
    else if (name === 'DeleteObjectCommand') objects.delete(Key);
    else if (name === 'HeadObjectCommand') {
      const found = objects.get(Key);
      if (!found)
        throw new S3ServiceException({
          name: 'NotFound',
          $fault: 'client',
          $metadata: { httpStatusCode: 404 },
          message: 'missing',
        });
      return { ContentLength: found.body.length, ContentType: found.type };
    } else if (name === 'GetObjectCommand') {
      const found = objects.get(Key);
      const end = Number(Range?.split('-')[1] ?? found?.body.length);
      return {
        Body: {
          transformToByteArray: async () => new Uint8Array(found!.body.subarray(0, end + 1)),
        },
      };
    }
    return {};
  }) as unknown as S3Client['send'];
  return client;
}

imageStorageContract('memory', () => createMemoryStorage('https://images.example.test'));
imageStorageContract('s3 (stand-in client)', () => createS3Storage(options, fakeS3Client()));

describe('S3 upload ticket', () => {
  it('signs the type and size, so the browser cannot send a different file', async () => {
    const storage = createS3Storage(
      options,
      new S3Client({
        endpoint: options.endpoint,
        region: options.region,
        credentials: { accessKeyId: options.accessKeyId, secretAccessKey: options.secretAccessKey },
      }),
    );
    const ticket = await storage.createUploadUrl({ contentType: 'image/webp', size: 4096 });
    const url = new URL(ticket.url);
    expect(url.hostname).toContain('r2.cloudflarestorage.com');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toContain('content-length');
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toContain('content-type');
    expect(isImageKey(ticket.key)).toBe(true);
    expect(ticket.url).not.toContain(options.secretAccessKey);
  });
});

describe('image keys', () => {
  it('accepts only products/<id>.<jpg|png|webp>', () => {
    expect(isImageKey('products/abc-123.jpg')).toBe(true);
    expect(isImageKey('../etc/passwd')).toBe(false);
    expect(isImageKey('products/a.gif')).toBe(false);
    expect(isImageKey('products/a/b.png')).toBe(false);
  });
});

const localDir = mkdtempSync(join(tmpdir(), 'playpeak-images-'));
afterAll(() => rmSync(localDir, { recursive: true, force: true }));
imageStorageContract('local disk', () =>
  createLocalStorage({ directory: localDir, publicBase: 'http://localhost:4000/dev-images' }),
);

describe('local disk', () => {
  it('refuses a key that tries to leave the folder', async () => {
    const storage = createLocalStorage({
      directory: localDir,
      publicBase: 'http://localhost:4000/dev-images',
    });
    await expect(storage.put('../../escape.png', Buffer.from('x'), 'image/png')).rejects.toThrow(
      'not an image key',
    );
    await expect(storage.stat('products/../../etc.png')).rejects.toThrow();
  });
});

describe('choosing storage', () => {
  const bucket = {
    S3_ENDPOINT: 'https://example.r2.cloudflarestorage.com',
    S3_BUCKET: 'b',
    S3_ACCESS_KEY_ID: 'a',
    S3_SECRET_ACCESS_KEY: 's',
    S3_PUBLIC_URL: 'https://images.example.test/',
  };

  it('uses a bucket when all five settings are given', () => {
    const chosen = chooseStorage(testSettings(bucket));
    expect(chosen.kind).toBe('s3');
    expect(chosen.storage.publicUrl('products/a.jpg')).toBe(
      'https://images.example.test/products/a.jpg',
    );
  });

  it('uses the local disk in development when any setting is missing', () => {
    expect(chooseStorage(testSettings({ ...bucket, S3_BUCKET: '' })).kind).toBe('local');
  });

  it('stops production from starting without a bucket', () => {
    expect(() => chooseStorage(testSettings({ NODE_ENV: 'production' }))).toThrow(
      /Image storage is not set up/,
    );
  });
});
