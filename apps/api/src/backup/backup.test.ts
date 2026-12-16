import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { blobStoreContract } from './blob-store.contract';
import { decrypt, encrypt } from './encryption';
import { backupsToDelete, namesFor } from './retention';
import { latestBackup, restoreBackup, runBackup } from './backup.service';
import { createMemoryBlobStore } from './providers/memory/memory.blob-store';
import { testSettings } from '../../test/test-settings';

blobStoreContract('memory', createMemoryBlobStore);

describe('encryption', () => {
  it('opens only with the same key, and a changed file is refused', () => {
    const sealed = encrypt(Buffer.from('secret orders'), 'a-long-random-key-1234567890');
    expect(decrypt(sealed, 'a-long-random-key-1234567890').toString()).toBe('secret orders');
    expect(() => decrypt(sealed, 'another-key-another-key-123')).toThrow(/wrong key/);
    const damaged = Buffer.from(sealed);
    damaged[damaged.length - 1] = (damaged[damaged.length - 1] ?? 0) ^ 1;
    expect(() => decrypt(damaged, 'a-long-random-key-1234567890')).toThrow(/damaged/);
    expect(() => decrypt(Buffer.from('not a backup at all'), 'x')).toThrow(
      /not a Play Peak backup/,
    );
  });

  it('does not show what it holds', () => {
    expect(
      encrypt(Buffer.from('visible-text-here'), 'key-key-key-key-key-key').toString('latin1'),
    ).not.toContain('visible-text');
  });
});

describe('retention', () => {
  const days = (n: number) =>
    Array.from({ length: n }, (_, i) => `daily/2026-12-${String(i + 1).padStart(2, '0')}.bak`);
  it('keeps the newest 7 daily and 4 weekly', () => {
    const weekly = [
      '2026-11-01',
      '2026-11-08',
      '2026-11-15',
      '2026-11-22',
      '2026-11-29',
      '2026-12-06',
    ].map((d) => `weekly/${d}.bak`);
    const gone = backupsToDelete({ daily: days(9), weekly });
    expect(gone.sort()).toEqual([
      'daily/2026-12-01.bak',
      'daily/2026-12-02.bak',
      'weekly/2026-11-01.bak',
      'weekly/2026-11-08.bak',
    ]);
  });

  it('writes a weekly copy only on a Sunday', () => {
    expect(namesFor(new Date('2026-12-16T03:00:00Z'))).toEqual(['daily/2026-12-16.bak']);
    expect(namesFor(new Date('2026-12-20T03:00:00Z'))).toEqual([
      'daily/2026-12-20.bak',
      'weekly/2026-12-20.bak',
    ]);
  });
});

describe('backup and restore', () => {
  let source: mongoose.Connection;
  let target: mongoose.Connection;
  beforeAll(async () => {
    source = await mongoose.createConnection(testSettings().MONGODB_URI).asPromise();
    target = await mongoose.createConnection(testSettings().MONGODB_URI).asPromise();
  });
  afterAll(async () => {
    await source.dropDatabase();
    await target.dropDatabase();
    await Promise.all([source.close(), target.close()]);
  });

  it('restores into an empty database exactly, with ids and dates intact, and refuses a database that has data', async () => {
    const id = new mongoose.Types.ObjectId();
    const when = new Date('2026-12-01T10:30:00Z');
    await source
      .collection('orders')
      .insertOne({ _id: id, orderNumber: 'PP-000007', placedAt: when, items: [{ qty: 2 }] });
    await source.collection('products').insertMany([{ name: 'A' }, { name: 'B' }]);
    const store = createMemoryBlobStore();
    const secret = 'a-long-random-key-1234567890';
    const now = () => new Date('2026-12-16T03:00:00Z');

    const result = await runBackup({ db: source.db!, store, secret, now });
    expect(result.written).toEqual(['daily/2026-12-16.bak']);
    expect(await latestBackup(store)).toBe('daily/2026-12-16.bak');
    expect([...store.files.values()][0]?.toString('latin1')).not.toContain('PP-000007');

    const report = await restoreBackup({ db: target.db!, store, secret }, 'daily/2026-12-16.bak');
    expect(report).toEqual({ collections: 2, documents: 3 });
    const order = await target.collection('orders').findOne({ _id: id });
    expect(order).toMatchObject({ orderNumber: 'PP-000007', items: [{ qty: 2 }] });
    expect(order?.placedAt).toEqual(when);

    await expect(
      restoreBackup({ db: target.db!, store, secret }, 'daily/2026-12-16.bak'),
    ).rejects.toThrow(/not empty/);
    await expect(
      restoreBackup({ db: target.db!, store, secret }, 'daily/none.bak'),
    ).rejects.toThrow(/no backup named/);
  });

  it('deletes backups past the keep rules after writing a new one', async () => {
    const store = createMemoryBlobStore();
    for (let day = 1; day <= 8; day++)
      await store.put(`daily/2026-12-${String(day).padStart(2, '0')}.bak`, Buffer.from('x'));
    const result = await runBackup({
      db: source.db!,
      store,
      secret: 'k'.repeat(24),
      now: () => new Date('2026-12-16T03:00:00Z'),
    });
    expect(result.deleted.sort()).toEqual(['daily/2026-12-01.bak', 'daily/2026-12-02.bak']);
    expect(await store.list('daily/')).toHaveLength(7);
  });
});
