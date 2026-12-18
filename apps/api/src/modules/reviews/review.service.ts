import type { PutReviewBody } from '@playpeak/shared';
import type { IdentityProvider } from '../../platform/auth/identity.port';
import type { Database } from '../../platform/database';
import type { TransactionHandle } from '../../platform/database/database.port';
import { AppError } from '../../platform/http/app-error';
import type { ProductRepository } from '../products';
import {
  toMyView,
  toPublicView,
  type MyReviewView,
  type PublicReviewView,
} from './review.presenter';
import type { ReviewRecord, ReviewRepository } from './review.repository';

export interface ReviewServiceDeps {
  reviews: ReviewRepository;
  products: Pick<ProductRepository, 'findBySlug' | 'findStockByIds' | 'adjustRating'>;
  identity: Pick<IdentityProvider, 'getUser'>;
  database: Database;
  /** The id of a Delivered order of this person's that holds the product, or null. Supplied by orders. */
  deliveredOrderId: (userId: string, productId: string) => Promise<string | null>;
  /** Called when a published review of a product goes or changes, so its summary can be rewritten (spec 005). */
  onPublishedChange?: (productId: string) => void;
}

export interface ReviewService {
  listPublished(
    slug: string,
    paging: { page: number; pageSize: number },
  ): Promise<{ items: PublicReviewView[]; total: number }>;
  mine(
    userId: string,
    productId: string,
  ): Promise<{ canReview: boolean; review: MyReviewView | null }>;
  save(userId: string, productId: string, content: PutReviewBody): Promise<MyReviewView>;
  remove(userId: string, productId: string): Promise<{ outcome: 'deleted' }>;
  /** Removes every review a person wrote and corrects the ratings, inside the caller's transaction (ACC-2). */
  removeAllOf(userId: string, tx: TransactionHandle): Promise<void>;
}

/** What a review adds to the product's totals while it is published. */
export const ratingOf = (review: ReviewRecord): { count: number; sum: number } =>
  review.status === 'published' ? { count: 1, sum: review.rating } : { count: 0, sum: 0 };

const NOT_FOUND = () => new AppError('NOT_FOUND', 'We could not find that game.');

/** "Asha Rao" is shown as "Asha": a review never carries a full name (REV-3). */
const shownName = (name: string): string => name.trim().split(/\s+/)[0] || 'A customer';

class Reviews implements ReviewService {
  constructor(private readonly deps: ReviewServiceDeps) {}

  private async availableProduct(productId: string) {
    const [found] = await this.deps.products.findStockByIds([productId]);
    if (!found) throw NOT_FOUND();
    return found;
  }

  /** A review that was published has gone or changed: the product's summary is out of date. */
  private changed(review: ReviewRecord | null) {
    if (review?.status === 'published') this.deps.onPublishedChange?.(review.productId);
  }

  /** Takes a review's rating out of the product's totals, if it was counting. */
  private takeOff(review: ReviewRecord, tx: TransactionHandle) {
    const { count, sum } = ratingOf(review);
    return count
      ? this.deps.products.adjustRating(review.productId, { count: -count, sum: -sum }, tx)
      : null;
  }

  async listPublished(slug: string, paging: { page: number; pageSize: number }) {
    const product = await this.deps.products.findBySlug(slug);
    if (!product) throw NOT_FOUND();
    const { items, total } = await this.deps.reviews.listPublished(product.id, paging);
    return { items: items.map(toPublicView), total };
  }

  async mine(userId: string, productId: string) {
    const product = await this.availableProduct(productId);
    const [review, order] = await Promise.all([
      this.deps.reviews.findMine(userId, productId),
      this.deps.deliveredOrderId(userId, productId),
    ]);
    return {
      canReview: Boolean(order) && !product.archived,
      review: review ? toMyView(review) : null,
    };
  }

  async save(userId: string, productId: string, content: PutReviewBody) {
    const { reviews, identity, database, deliveredOrderId } = this.deps;
    const product = await this.availableProduct(productId);
    if (product.archived)
      throw new AppError('PRODUCT_UNAVAILABLE', 'This game is not available now.');
    const orderId = await deliveredOrderId(userId, productId);
    if (!orderId)
      throw new AppError(
        'REVIEW_NOT_ALLOWED',
        'You can review a game once an order that includes it has been delivered.',
      );
    const authorName = shownName((await identity.getUser(userId))?.name ?? '');
    const saved = await database.runInTransaction(async (tx) => {
      const result = await reviews.saveMine(
        { userId, productId, orderId, authorName },
        content,
        tx,
      );
      // A review being edited stops counting until it is approved again.
      if (result.before) await this.takeOff(result.before, tx);
      return result;
    });
    this.changed(saved.before);
    return toMyView(saved.review);
  }

  async remove(userId: string, productId: string) {
    const { reviews, database } = this.deps;
    const removed = await database.runInTransaction(async (tx) => {
      const review = await reviews.deleteMine(userId, productId, tx);
      if (review) await this.takeOff(review, tx);
      return review;
    });
    if (!removed) throw new AppError('NOT_FOUND', 'You have not reviewed this game.');
    this.changed(removed);
    return { outcome: 'deleted' as const };
  }

  async removeAllOf(userId: string, tx: TransactionHandle) {
    for (const review of await this.deps.reviews.deleteAllOf(userId, tx)) {
      await this.takeOff(review, tx);
      this.changed(review);
    }
  }
}

/** A class, so each method is its own function under the 50-line limit (docs/RULES.md §2). */
export const createReviewService = (deps: ReviewServiceDeps): ReviewService => new Reviews(deps);
