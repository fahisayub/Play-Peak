import { z } from 'zod';

/** Trimmed, Unicode-normalised text with a length ceiling (docs/DATA-MODEL.md §2). */
export function text(max: number, options: { min?: number; label?: string } = {}) {
  const { min = 1, label = 'This' } = options;
  const tooShort =
    min <= 1 ? `${label} can't be empty.` : `${label} needs at least ${min} characters.`;
  return z
    .string({ error: `${label} must be text.` })
    .transform((value) => value.normalize('NFC').trim())
    .pipe(z.string().min(min, tooShort).max(max, `${label} can be up to ${max} characters.`));
}

/** Text that may be left out or empty; empty becomes undefined. */
export function optionalText(max: number, label = 'This') {
  return z
    .string()
    .optional()
    .transform((value) => value?.normalize('NFC').trim() || undefined)
    .pipe(z.string().max(max, `${label} can be up to ${max} characters.`).optional());
}

export const email = z
  .string({ error: 'Enter your email address.' })
  .transform((value) => value.normalize('NFC').trim().toLowerCase())
  .pipe(z.email('Enter an email address like name@example.com.').max(254));

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'That is not a valid id.');
export const idParams = z.object({ id: objectId });
export const productIdParams = z.object({ productId: objectId });

/** A whole number from a query string; blank means "not given". */
export function queryInt(min: number, max: number) {
  return z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    z.coerce.number().int().min(min).max(max).optional(),
  );
}

export function pageQuery(defaultSize: number, maxSize: number) {
  return z.object({
    page: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(1).max(10_000).default(1),
    ),
    pageSize: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(1).max(maxSize).default(defaultSize),
    ),
  });
}

export function cursorQuery(defaultSize: number, maxSize: number) {
  return z.object({
    cursor: z.string().max(200).optional(),
    limit: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().min(1).max(maxSize).default(defaultSize),
    ),
  });
}

/** A query string flag: "true" or "false". */
export const queryBool = z.preprocess(
  (value) => (value === 'true' ? true : value === 'false' ? false : value),
  z.boolean().optional(),
);
