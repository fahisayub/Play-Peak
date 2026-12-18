import { publicFetch } from '@/lib/api/public-fetch';
import { Rating } from './rating';
import type { ProductDetailData } from './catalogue-types';
import { ReviewList } from './review-list';
import { ReviewSummary } from './review-summary';
import { readSummary } from './read-summary';
import type { PublicReview } from './review-types';
import { YourReview } from './your-review';

async function firstPage(slug: string) {
  try {
    const response = await publicFetch(`/api/v1/products/${encodeURIComponent(slug)}/reviews`);
    if (!response.ok) return null;
    const body = (await response.json()) as {
      data: PublicReview[];
      meta: { pageCount: number };
    };
    return { items: body.data, pageCount: body.meta.pageCount };
  } catch {
    return null;
  }
}

/**
 * The average and the published reviews, then the shopper's own. If the reviews cannot be read the rest of the
 * page still works and this area says so (docs/SCREENS.md, Product).
 */
export async function ProductReviews({ product }: { product: ProductDetailData }) {
  const [page, summary] = await Promise.all([firstPage(product.slug), readSummary(product.slug)]);
  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      className="mt-16 border-t border-rule pt-6"
    >
      <h2 id="reviews-heading">Reviews</h2>
      <div className="mt-2">
        <Rating average={product.ratingAverage} count={product.ratingCount} />
      </div>
      {summary ? <ReviewSummary summary={summary} /> : null}
      <div className="mt-4 flex flex-col gap-8">
        {!page ? <p>We could not load the reviews right now. Please try again later.</p> : null}
        {page && page.items.length === 0 ? <p>No reviews yet.</p> : null}
        {page && page.items.length > 0 ? (
          <ReviewList slug={product.slug} initial={page.items} pageCount={page.pageCount} />
        ) : null}
        <YourReview productId={product.id} productName={product.name} />
      </div>
    </section>
  );
}
