import type { mongo } from 'mongoose';

type Db = mongo.Db;
import { exportDatabase, importDatabase, type ImportReport } from './archive';
import type { BlobStore } from './blob-store.port';
import { decrypt, encrypt } from './encryption';
import { backupsToDelete, namesFor } from './retention';

export interface BackupDeps {
  db: Db;
  store: BlobStore;
  /** The long text in `BACKUP_ENCRYPTION_KEY`. */
  secret: string;
  now: () => Date;
}

/** Exports, encrypts and stores today's backup (and this week's, on a Sunday), then deletes the ones past the keep rules. */
export async function runBackup({
  db,
  store,
  secret,
  now,
}: BackupDeps): Promise<{ written: string[]; deleted: string[] }> {
  const sealed = encrypt(await exportDatabase(db), secret);
  const written = namesFor(now());
  for (const key of written) await store.put(key, sealed);
  const [daily, weekly] = await Promise.all([store.list('daily/'), store.list('weekly/')]);
  const deleted = backupsToDelete({ daily, weekly });
  for (const key of deleted) await store.delete(key);
  return { written, deleted };
}

/** The newest daily backup's name, for "restore the latest". */
export async function latestBackup(store: BlobStore): Promise<string | null> {
  return (await store.list('daily/')).sort().reverse()[0] ?? null;
}

/** Opens one stored backup and puts it into an empty database. */
export async function restoreBackup(
  deps: Pick<BackupDeps, 'db' | 'store' | 'secret'>,
  key: string,
): Promise<ImportReport> {
  const sealed = await deps.store.get(key);
  if (!sealed) throw new Error(`There is no backup named ${key}.`);
  return importDatabase(deps.db, decrypt(sealed, deps.secret));
}
