import mongoose from 'mongoose';
import { backupSettingsSchema } from '../src/backup/backup-settings';
import { runBackup } from '../src/backup/backup.service';
import { createS3BlobStore } from '../src/backup/providers/s3/s3.blob-store';
import { loadRootEnvFile, parseSettings } from '../src/config/load-settings';

/** The daily job's backup step (docs/OPERATIONS.md section 5): export, encrypt, store, then delete what is past the keep rules. */
async function main(): Promise<void> {
  loadRootEnvFile();
  const s = parseSettings(backupSettingsSchema, process.env);
  const connection = await mongoose.createConnection(s.BACKUP_MONGODB_URI).asPromise();
  try {
    const store = createS3BlobStore({
      endpoint: s.BACKUP_S3_ENDPOINT,
      bucket: s.BACKUP_S3_BUCKET,
      accessKeyId: s.BACKUP_S3_ACCESS_KEY_ID,
      secretAccessKey: s.BACKUP_S3_SECRET_ACCESS_KEY,
    });
    const db = connection.db;
    if (!db) throw new Error('The database connection is not ready.');
    const { written, deleted } = await runBackup({
      db,
      store,
      secret: s.BACKUP_ENCRYPTION_KEY,
      now: () => new Date(),
    });
    console.log(`Backup stored: ${written.join(', ')}. Old copies deleted: ${deleted.length}.`);
  } finally {
    await connection.close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
