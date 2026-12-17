import type { ReviewSummaryView } from '@playpeak/shared';
import { publicFetch } from '@/lib/api/public-fetch';

const isSummary = (value: unknown): value is ReviewSummaryView => {
  const maybe = value as Partial<ReviewSummaryView> | null;
  return (
    typeof maybe?.text === 'string' &&
    Array.isArray(maybe.tags) &&
    typeof maybe.reviewCount === 'number' &&
    typeof maybe.updatedAt === 'string'
  );
};

/**
 * The stored "Customers say" summary, or null. Any trouble means no summary: the reviews and the rest of the
 * page work exactly as before (SUM-9).
 */
export async function readSummary(slug: string): Promise<ReviewSummaryView | null> {
  try {
    const response = await publicFetch(
      `/api/v1/products/${encodeURIComponent(slug)}/review-summary`,
    );
    if (!response.ok) return null;
    const body = (await response.json()) as { data: unknown };
    return isSummary(body.data) ? body.data : null;
  } catch {
    return null;
  }
}
