import { z } from 'zod';
import { BOX_AGE_MAX, BOX_AGE_MIN } from '../age-stages';
import { isValidGtin } from '../gtin';
import { PAGE_SIZES, PRODUCT_IMAGES, TEXT_LIMITS, UPLOAD } from '../limits';
import { ORDER_STATUSES, PAYMENT_STATUSES, REVIEW_STATUSES } from '../order-status';
import { STAFF_ROLES } from '../permissions';
import { PLAYERS_MAX, PLAYERS_MIN, PLAY_TIME_MAX, PLAY_TIME_MIN } from '../players';
import { cursorQuery, optionalText, pageQuery, queryBool, text } from './common';

const imageSchema = z.object({
  key: z.string().min(1).max(200),
  alt: text(TEXT_LIMITS.imageAlt, { label: 'The picture description' }),
  width: z.number().int().positive().max(10_000).optional(),
  height: z.number().int().positive().max(10_000).optional(),
});

/** A whole number in a range, with words a person can act on rather than the library's. */
const wholeNumber = (min: number, max: number, label: string) =>
  z
    .number({ error: `Enter ${label}.` })
    .int(`${label[0]?.toUpperCase()}${label.slice(1)} must be a whole number.`)
    .min(min, `Use ${min} or more.`)
    .max(max, `Use ${max} or fewer.`);

const rangeFields = {
  minPlayers: wholeNumber(PLAYERS_MIN, PLAYERS_MAX, 'the fewest players'),
  maxPlayers: wholeNumber(PLAYERS_MIN, PLAYERS_MAX, 'the most players'),
  playTimeMin: wholeNumber(PLAY_TIME_MIN, PLAY_TIME_MAX, 'the shortest play time'),
  playTimeMax: wholeNumber(PLAY_TIME_MIN, PLAY_TIME_MAX, 'the longest play time'),
};

const productFields = {
  name: text(TEXT_LIMITS.productName, { label: 'The name' }),
  brand: text(TEXT_LIMITS.brand, { label: 'The brand' }),
  sku: text(TEXT_LIMITS.sku, { label: 'The SKU' }),
  gtin: z
    .string()
    .trim()
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || isValidGtin(value), 'Enter a valid barcode number.'),
  countryOfOrigin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z]{2})?$/, 'Use a two-letter country code, such as IN.')
    .optional(),
  description: text(TEXT_LIMITS.productDescription, { label: 'The description' }),
  categoryId: z
    .string({ error: 'Choose a category.' })
    .regex(/^[a-f\d]{24}$/i, 'Choose a category.'),
  boxAge: wholeNumber(BOX_AGE_MIN, BOX_AGE_MAX, 'the age on the box'),
  ...rangeFields,
  priceMinor: z.number({ error: 'Enter a price.' }).int().positive('Enter a price above zero.'),
  stock: z.number({ error: 'Enter the stock.' }).int().min(0, "Stock can't be below 0."),
  hasSmallParts: z.boolean(),
  images: z
    .array(imageSchema)
    .min(PRODUCT_IMAGES.min, 'Add at least one picture.')
    .max(PRODUCT_IMAGES.max, `Add up to ${PRODUCT_IMAGES.max} pictures.`),
};

type Ranges = Partial<Record<keyof typeof rangeFields, number>>;

/** "Most" may not be below "fewest" for players and for play time. */
function checkRanges(value: Ranges, ctx: z.RefinementCtx) {
  if (
    value.minPlayers !== undefined &&
    value.maxPlayers !== undefined &&
    value.minPlayers > value.maxPlayers
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['maxPlayers'],
      message: "The most can't be fewer than the fewest.",
    });
  }
  if (
    value.playTimeMin !== undefined &&
    value.playTimeMax !== undefined &&
    value.playTimeMin > value.playTimeMax
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['playTimeMax'],
      message: "The longest can't be shorter than the shortest.",
    });
  }
}

export const createProductBody = z.object(productFields).superRefine(checkRanges);

/**
 * An admin save names the version they read; a stale one is refused (Q22). A save that carries a stock also names the
 * stock they read (`stockWas`), because sales change the stock without changing the version (STK-1).
 */
export const updateProductBody = z
  .object(productFields)
  .partial()
  .extend({ version: z.number().int().min(0), stockWas: z.number().int().min(0).optional() })
  .superRefine(checkRanges)
  .refine((body) => body.stock === undefined || body.stockWas !== undefined, {
    path: ['stock'],
    message: 'Reload the game and try again.',
  });

export const adminProductsQuery = pageQuery(
  PAGE_SIZES.adminProducts.default,
  PAGE_SIZES.adminProducts.max,
).extend({
  q: z.string().trim().max(TEXT_LIMITS.searchQuery).optional(),
  category: z.string().trim().max(60).optional(),
  archived: queryBool,
});

export const categoryBody = z.object({
  name: text(TEXT_LIMITS.categoryName, { label: 'The name' }),
  description: optionalText(TEXT_LIMITS.categoryDescription, 'The description'),
});

export const adminOrdersQuery = cursorQuery(
  PAGE_SIZES.adminCursor.default,
  PAGE_SIZES.adminCursor.max,
).extend({
  status: z.enum(ORDER_STATUSES).optional(),
});
export const adminPaymentsQuery = cursorQuery(
  PAGE_SIZES.adminCursor.default,
  PAGE_SIZES.adminCursor.max,
).extend({
  status: z.enum(PAYMENT_STATUSES).optional(),
  /** An order number, a shopper's email, or a provider's payment, order or refund id. */
  q: z.string().trim().max(100).optional(),
});

/** Why staff are cancelling, kept on the payment's timeline. */
export const cancelAndRefundBody = z.object({
  reason: z.string().trim().min(3, 'Say why, in a few words.').max(200),
});
export const orderStatusBody = z.object({ status: z.enum(ORDER_STATUSES) });

export const adminCustomersQuery = cursorQuery(
  PAGE_SIZES.adminCursor.default,
  PAGE_SIZES.adminCursor.max,
).extend({
  q: z.string().trim().max(TEXT_LIMITS.searchQuery).optional(),
});
export const customerBody = z.object({ disabled: z.boolean() });

export const adminReviewsQuery = cursorQuery(
  PAGE_SIZES.adminCursor.default,
  PAGE_SIZES.adminCursor.max,
).extend({
  status: z.enum(REVIEW_STATUSES).default('pending'),
});
export const moderateReviewBody = z.object({
  status: z.enum(['published', 'rejected']),
  version: z.number().int().min(0),
});

export const uploadUrlBody = z.object({
  contentType: z.enum(UPLOAD.contentTypes, { error: 'Use a JPG, PNG or WebP picture.' }),
  size: z.number().int().positive().max(UPLOAD.maxBytes, 'Pictures can be up to 2 MB.'),
});

export type CreateProductBody = z.infer<typeof createProductBody>;
export type UpdateProductBody = z.infer<typeof updateProductBody>;

/** Team access (docs/specs/001). A person is added by the email of an account they already made. */
export const teamQuery = cursorQuery(PAGE_SIZES.adminCursor.default, PAGE_SIZES.adminCursor.max);
export const addTeamMemberBody = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Enter their email address.')),
  role: z.enum(STAFF_ROLES, { error: 'Choose a role.' }),
});
export const teamRoleBody = z.object({ role: z.enum(STAFF_ROLES, { error: 'Choose a role.' }) });
export const teamChangesQuery = z.object({
  limit: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.coerce.number().int().min(1).max(50).default(20),
  ),
});
