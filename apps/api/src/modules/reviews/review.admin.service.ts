import type { ReviewStatus } from '@playpeak/shared';
import type { Database } from '../../platform/database';
import { AppError } from '../../platform/http/app-error';
import type { ProductRepository } from '../products';
import { toAdminReviewView, type AdminReviewView } from './review.presenter';
import type { ReviewRepository } from './review.repository';
import { ratingOf } from './review.service';

export interface ReviewAdminService {
  list(query: {
    status: ReviewStatus;
    cursor?: string;
    limit: number;
  }): Promise<{ items: AdminReviewView[]; nextCursor: string | null }>;
  moderate(
    adminId: string,
    id: string,
    change: { status: 'published' | 'rejected'; version: number },
  ): Promise<AdminReviewView>;
}

export function createReviewAdminService(deps: {
  reviews: ReviewRepository;
  products: Pick<ProductRepository, 'findStockByIds' | 'adjustRating'>;
  database: Database;
  now: () => Date;
}): ReviewAdminService {
  const { reviews, products, database, now } = deps;

  async function nameOf(productId: string): Promise<string> {
    const [product] = await products.findStockByIds([productId]);
    return product?.name ?? 'A deleted game';
  }

  return {
    async list(query) {
      const { items, nextCursor } = await reviews.listForAdmin(query);
      const found = await products.findStockByIds([...new Set(items.map((r) => r.productId))]);
      const names = new Map(found.map((product) => [product.id, product.name]));
      return {
        items: items.map((review) =>
          toAdminReviewView(review, names.get(review.productId) ?? 'A deleted game'),
        ),
        nextCursor,
      };
    },

    async moderate(adminId, id, { status, version }) {
      // The new status and the product's totals change together, or not at all (REV-3).
      const result = await database.runInTransaction(async (tx) => {
        const moved = await reviews.moderate({ id, version, status, adminId, at: now() }, tx);
        if (moved.outcome !== 'saved') return moved;
        const was = ratingOf(moved.before);
        const nowCounts = ratingOf(moved.review);
        const count = nowCounts.count - was.count;
        const sum = nowCounts.sum - was.sum;
        if (count || sum) await products.adjustRating(moved.review.productId, { count, sum }, tx);
        return moved;
      });
      if (result.outcome === 'not_found')
        throw new AppError('NOT_FOUND', 'We could not find that review.');
      if (result.outcome === 'stale')
        throw new AppError(
          'STALE_VERSION',
          'This review changed since you opened it. Reload the list and try again.',
        );
      return toAdminReviewView(result.review, await nameOf(result.review.productId));
    },
  };
}
