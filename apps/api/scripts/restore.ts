import mongoose from 'mongoose';
import { restoreSettingsSchema } from '../src/backup/backup-settings';
import { latestBackup, restoreBackup } from '../src/backup/backup.service';
import { createS3BlobStore } from '../src/backup/providers/s3/s3.blob-store';
import { loadRootEnvFile, parseSettings } from '../src/config/load-settings';

/**
 * Opens a stored backup into an EMPTY database: `bun run restore -- latest` or `bun run restore -- daily/2026-12-16.bak`.
 * It refuses a database that already has data. Run it into a new empty database first, to prove the backup opens.
 */
async function main(): Promise<void> {
  loadRootEnvFile();
  const s = parseSettings(restoreSettingsSchema, process.env);
  const store = createS3BlobStore({
    endpoint: s.BACKUP_S3_ENDPOINT,
    bucket: s.BACKUP_S3_BUCKET,
    accessKeyId: s.BACKUP_S3_ACCESS_KEY_ID,
    secretAccessKey: s.BACKUP_S3_SECRET_ACCESS_KEY,
  });
  const wanted = process.argv[2];
  const key = wanted === 'latest' ? await latestBackup(store) : wanted;
  if (!key) throw new Error('Say which backup: "latest" or a name such as daily/2026-12-16.bak.');
  const connection = await mongoose.createConnection(s.RESTORE_MONGODB_URI).asPromise();
  try {
    const db = connection.db;
    if (!db) throw new Error('The database connection is not ready.');
    const report = await restoreBackup({ db, store, secret: s.BACKUP_ENCRYPTION_KEY }, key);
    console.log(
      `Restored ${key}: ${report.documents} documents in ${report.collections} collections.`,
    );
  } finally {
    await connection.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
