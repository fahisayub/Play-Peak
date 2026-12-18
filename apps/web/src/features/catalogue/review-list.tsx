'use client';

import { useState } from 'react';
import { InlineError } from '@/components/inline-error';
import { Button } from '@/components/ui/button';
import { apiRequest } from '@/lib/api/browser-request';
import { ReviewCard } from './review-card';
import type { PublicReview } from './review-types';

interface ReviewListProps {
  slug: string;
  initial: PublicReview[];
  pageCount: number;
}

/** Published reviews, newest first, 10 at a time with "Show more" (docs/SCREENS.md, Product). */
export function ReviewList({ slug, initial, pageCount }: ReviewListProps) {
  const [items, setItems] = useState(initial);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function more() {
    setBusy(true);
    const result = await apiRequest<PublicReview[]>(
      'GET',
      `/api/v1/products/${encodeURIComponent(slug)}/reviews?page=${page + 1}`,
    );
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setError(undefined);
    setItems((list) => [...list, ...result.data]);
    setPage(page + 1);
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {items.map((review, index) => (
          <ReviewCard key={`${review.createdAt}-${index}`} review={review} />
        ))}
      </ul>
      {error ? <InlineError message={error} /> : null}
      {page < pageCount ? (
        <div>
          <Button type="button" loading={busy} onClick={more}>
            Show more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
