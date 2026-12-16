import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

const MAGIC = Buffer.from('PPBK1');
const SALT = 16;
const IV = 12;
const TAG = 16;

/** The key is made from the long text in `BACKUP_ENCRYPTION_KEY` and a fresh salt, so no two backups share a key. */
const keyFrom = (secret: string, salt: Buffer): Buffer => scryptSync(secret, salt, 32);

export function encrypt(plain: Buffer, secret: string): Buffer {
  const salt = randomBytes(SALT);
  const iv = randomBytes(IV);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret, salt), iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([MAGIC, salt, iv, cipher.getAuthTag(), body]);
}

/** Throws a plain message when the key is wrong or the file was changed (GCM checks both). */
export function decrypt(sealed: Buffer, secret: string): Buffer {
  if (!sealed.subarray(0, MAGIC.length).equals(MAGIC))
    throw new Error('This is not a Play Peak backup.');
  let at = MAGIC.length;
  const salt = sealed.subarray(at, (at += SALT));
  const iv = sealed.subarray(at, (at += IV));
  const tag = sealed.subarray(at, (at += TAG));
  const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret, salt), iv);
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(sealed.subarray(at)), decipher.final()]);
  } catch {
    throw new Error('The backup could not be opened: wrong key, or the file is damaged.');
  }
}
