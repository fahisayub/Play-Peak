import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { TEXT_LIMITS } from '@playpeak/shared';
import type { Database } from '../platform/database/database.port';
import type { ProductRepository } from '../modules/products';
import type { ReviewRepository } from '../modules/reviews';

const reviewSchema = z.object({
  product: z.string().min(1),
  author: z.string().min(1).max(TEXT_LIMITS.userName),
  rating: z.number().int().min(1).max(5),
  title: z.string().max(TEXT_LIMITS.reviewTitle),
  body: z.string().max(TEXT_LIMITS.reviewBody),
});

const fileSchema = z.object({ reviews: z.array(reviewSchema) });

export type SeedReview = z.infer<typeof reviewSchema>;

export interface ReviewDeps {
  database: Database;
  products: ProductRepository;
  reviews: ReviewRepository;
}

/** Reads and checks `seed/reviews.json`, so a typo stops the seed before anything is written. */
export async function loadSeedReviews(file: string): Promise<SeedReview[]> {
  const parsed = fileSchema.safeParse(JSON.parse(await readFile(file, 'utf8')));
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.join('.') ?? '';
    throw new Error(
      `seed/reviews.json is not valid at ${where}: ${parsed.error.issues[0]?.message}`,
    );
  }
  return parsed.data.reviews;
}

/** A stable 24-character id, so the same review always gets the same reviewer and order and a second run adds nothing. */
const fakeId = (...parts: string[]): string =>
  createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 24);

async function addOne(
  deps: ReviewDeps,
  productId: string,
  review: SeedReview & { position: number },
) {
  const { position } = review;
  const userId = fakeId('demo-reviewer', review.product, String(position));
  if (await deps.reviews.findMine(userId, productId)) return 0;
  await deps.database.runInTransaction(async (tx) => {
    const saved = await deps.reviews.saveMine(
      {
        userId,
        productId,
        orderId: fakeId('demo-order', review.product, String(position)),
        authorName: review.author,
      },
      { rating: review.rating, title: review.title, body: review.body },
      tx,
    );
    await deps.reviews.moderate(
      {
        id: saved.review.id,
        version: saved.review.version,
        status: 'published',
        adminId: fakeId('demo-moderator'),
        at: new Date(),
      },
      tx,
    );
    await deps.products.adjustRating(productId, { count: 1, sum: review.rating }, tx);
  });
  return 1;
}

/**
 * Puts the reviews from `seed/reviews.json` on the shop, already published, so the stars show on the cards.
 * The reviewers and orders are made-up ids, not accounts. Safe to run again: a review already there is skipped.
 */
export async function seedReviews(deps: ReviewDeps, reviews: SeedReview[]): Promise<number> {
  let added = 0;
  const seen = new Map<string, number>();
  for (const review of reviews) {
    const product = await deps.products.findBySlug(review.product);
    if (!product)
      throw new Error(`seed/reviews.json names a product that does not exist: ${review.product}`);
    const position = seen.get(review.product) ?? 0;
    seen.set(review.product, position + 1);
    added += await addOne(deps, product.id, { ...review, position });
  }
  return added;
}
