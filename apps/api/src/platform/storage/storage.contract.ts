import { describe, expect, it } from 'vitest';
import type { ImageStorage } from './storage.port';

const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

/** Every ImageStorage adapter must pass this suite (docs/RULES.md §5). */
export function imageStorageContract(name: string, create: () => ImageStorage): void {
  describe(`ImageStorage contract: ${name}`, () => {
    it('gives a ticket whose key is a new image key under products/', async () => {
      const storage = create();
      const a = await storage.createUploadUrl({ contentType: 'image/png', size: 1000 });
      const b = await storage.createUploadUrl({ contentType: 'image/png', size: 1000 });
      expect(a.key).toMatch(/^products\/[\w-]+\.png$/);
      expect(a.key).not.toBe(b.key);
      expect(a.url).toContain(a.key);
      expect(a.expiresInSeconds).toBeGreaterThan(0);
    });

    it('refuses a type that is not JPG, PNG or WebP, and a file over 2 MB or empty', async () => {
      const storage = create();
      await expect(
        storage.createUploadUrl({ contentType: 'image/gif', size: 100 }),
      ).rejects.toThrow();
      await expect(
        storage.createUploadUrl({ contentType: 'image/png', size: 3 * 1024 * 1024 }),
      ).rejects.toThrow();
      await expect(
        storage.createUploadUrl({ contentType: 'image/png', size: 0 }),
      ).rejects.toThrow();
    });

    it('builds a public address from the key and not the other way round', () => {
      const storage = create();
      expect(storage.publicUrl('products/x.png')).toMatch(/^https?:\/\/.+\/products\/x\.png$/);
    });

    it('reports a missing file as null, and a stored one with its size and type', async () => {
      const storage = create();
      const { key } = await storage.createUploadUrl({
        contentType: 'image/png',
        size: PNG_START.length,
      });
      expect(await storage.stat(key)).toBeNull();
      await storage.put(key, PNG_START, 'image/png');
      expect(await storage.stat(key)).toEqual({ size: PNG_START.length, contentType: 'image/png' });
    });

    it('reads only the start of a file', async () => {
      const storage = create();
      const { key } = await storage.createUploadUrl({
        contentType: 'image/png',
        size: PNG_START.length,
      });
      await storage.put(key, PNG_START, 'image/png');
      expect([...(await storage.readStart(key, 4))]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    });

    it('deletes a file, and deleting one that is not there is fine', async () => {
      const storage = create();
      const { key } = await storage.createUploadUrl({
        contentType: 'image/png',
        size: PNG_START.length,
      });
      await storage.put(key, PNG_START, 'image/png');
      await storage.delete(key);
      expect(await storage.stat(key)).toBeNull();
      await expect(storage.delete(key)).resolves.toBeUndefined();
    });
  });
}
