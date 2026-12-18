import { UPLOAD } from '@playpeak/shared';
import { AppError } from '../../platform/http/app-error';
import { isImageKey } from '../../platform/storage/image-keys';
import { matchesContentType, SIGNATURE_BYTES } from '../../platform/storage/image-signature';
import type { ImageStorage } from '../../platform/storage/storage.port';

const PICTURE_PROBLEM = 'That picture could not be used. Use a JPG, PNG or WebP of up to 2 MB.';

function refuse(): never {
  throw new AppError('VALIDATION_ERROR', 'Check the highlighted fields.', {
    images: PICTURE_PROBLEM,
  });
}

/**
 * A new picture is accepted only if it is a key the server issued, the file is there, within the size limit, and
 * its first bytes are the type it claims. R2 cannot enforce a size on a signed upload, so this is the check that
 * counts (docs/API.md §9). A bad file is deleted.
 */
async function checkOne(storage: ImageStorage, key: string): Promise<void> {
  if (!isImageKey(key)) refuse();
  const stored = await storage.stat(key);
  if (!stored) refuse();
  const sizeOk = stored.size > 0 && stored.size <= UPLOAD.maxBytes;
  const typeOk = (UPLOAD.contentTypes as readonly string[]).includes(stored.contentType);
  if (!sizeOk || !typeOk) {
    await storage.delete(key);
    refuse();
  }
  if (!matchesContentType(await storage.readStart(key, SIGNATURE_BYTES), stored.contentType)) {
    await storage.delete(key);
    refuse();
  }
}

/** Checks the pictures that are new to this product; ones it already has were checked when they were added. */
export async function checkNewPictures(
  storage: ImageStorage,
  keys: readonly string[],
  alreadyHeld: readonly string[],
): Promise<void> {
  for (const key of keys.filter((candidate) => !alreadyHeld.includes(candidate))) {
    await checkOne(storage, key);
  }
}

/** Removes files a product no longer uses. A failure is not the admin's problem, so it is swallowed. */
export async function deleteUnused(
  storage: ImageStorage,
  keys: readonly string[],
  kept: readonly string[],
): Promise<void> {
  const removable = keys.filter((key) => !kept.includes(key) && isImageKey(key));
  await Promise.allSettled(removable.map((key) => storage.delete(key)));
}
