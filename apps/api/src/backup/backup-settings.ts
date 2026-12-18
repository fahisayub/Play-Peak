import { z } from 'zod';

/** What the backup job reads. These live in GitHub Actions secrets, not in the API's settings (docs/OPERATIONS.md section 5). */
export const backupSettingsSchema = z.object({
  BACKUP_MONGODB_URI: z.string().min(1),
  BACKUP_S3_ENDPOINT: z.url(),
  BACKUP_S3_BUCKET: z.string().min(1),
  BACKUP_S3_ACCESS_KEY_ID: z.string().min(1),
  BACKUP_S3_SECRET_ACCESS_KEY: z.string().min(1),
  BACKUP_ENCRYPTION_KEY: z.string().min(24, 'Use at least 24 random characters'),
});

/** A restore opens a backup into this database, which must be empty. */
export const restoreSettingsSchema = backupSettingsSchema
  .omit({ BACKUP_MONGODB_URI: true })
  .extend({ RESTORE_MONGODB_URI: z.string().min(1) });
