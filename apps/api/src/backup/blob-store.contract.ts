import { describe, expect, it } from 'vitest';
import type { BlobStore } from './blob-store.port';

/** Every BlobStore adapter must pass this suite (docs/RULES.md section 5). */
export function blobStoreContract(name: string, create: () => BlobStore): void {
  describe(`BlobStore contract: ${name}`, () => {
    it('keeps what was put, lists by prefix, and forgets what was deleted', async () => {
      const store = create();
      await store.put('daily/a.bak', Buffer.from('one'));
      await store.put('daily/b.bak', Buffer.from('two'));
      await store.put('weekly/c.bak', Buffer.from('three'));
      expect((await store.get('daily/a.bak'))?.toString()).toBe('one');
      expect((await store.list('daily/')).sort()).toEqual(['daily/a.bak', 'daily/b.bak']);
      await store.delete('daily/a.bak');
      expect(await store.get('daily/a.bak')).toBeNull();
      expect(await store.list('daily/')).toEqual(['daily/b.bak']);
    });

    it('answers null for a file that is not there, and deleting it is not an error', async () => {
      const store = create();
      expect(await store.get('nope')).toBeNull();
      await expect(store.delete('nope')).resolves.toBeUndefined();
    });

    it('replaces a file put twice under one key', async () => {
      const store = create();
      await store.put('k', Buffer.from('old'));
      await store.put('k', Buffer.from('new'));
      expect((await store.get('k'))?.toString()).toBe('new');
    });
  });
}
