'use client';

import { useState } from 'react';
import { formatDate, type ReviewStatus } from '@playpeak/shared';
import { EmptyState } from '@/components/empty-state';
import { Select } from '@/components/ui/select';
import { StarsLine } from '@/features/catalogue/stars-line';
import type { AdminReview } from './admin-types';
import { ListStatus } from './list-status';
import { LoadMore } from './load-more';
import { ReviewActions } from './review-actions';
import { SummariesSection } from './summaries-section';
import { usePagedList } from './use-paged-list';

const FILTER_LABEL: Record<ReviewStatus, string> = {
  pending: 'Waiting',
  published: 'Published',
  rejected: 'Not published',
};

/** Opens on waiting reviews, oldest first. The words cannot be edited; only publish or reject (docs/SCREENS.md). */
export function ReviewsScreen() {
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const list = usePagedList<AdminReview>(`/api/v1/admin/reviews?limit=20&status=${status}`);
  return (
    <section aria-labelledby="reviews-heading" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 id="reviews-heading">Reviews</h1>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">Show</span>
          <Select
            value={status}
            onValueChange={(value) => setStatus(value as ReviewStatus)}
            options={(Object.keys(FILTER_LABEL) as ReviewStatus[]).map((value) => ({
              value,
              label: FILTER_LABEL[value],
            }))}
          />
        </label>
      </div>
      <p className="text-ink-soft">Do not reject a review only because the rating is low.</p>
      <ListStatus
        error={list.error}
        loading={list.loading}
        count={list.items.length}
        onRetry={list.reload}
        empty={
          <EmptyState message={status === 'pending' ? 'Nothing waiting.' : 'No reviews here.'} />
        }
      />
      <ul className="flex flex-col gap-3">
        {list.items.map((review) => (
          <li
            key={review.id}
            className="flex flex-col gap-3 rounded-card border border-rule bg-card p-5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-heading text-xl font-bold">{review.productName}</p>
              <p className="text-[0.9375rem] text-ink-soft">
                {review.authorName}, {formatDate(review.createdAt, { withTime: false })}
              </p>
            </div>
            <StarsLine rating={review.rating} />
            {review.title ? <p className="font-semibold">{review.title}</p> : null}
            {review.body ? <p className="whitespace-pre-line">{review.body}</p> : null}
            <ReviewActions review={review} onChanged={(next) => list.remove(next.id)} />
          </li>
        ))}
      </ul>
      <LoadMore list={list} />
      <SummariesSection />
    </section>
  );
}
