import { formatDate } from '@playpeak/shared';
import { StarsLine } from './stars-line';
import type { PublicReview } from './review-types';

/** Stars, first name, date, title and text. A first name only, never an email or full name (REV-3). */
export function ReviewCard({ review }: { review: PublicReview }) {
  return (
    <li className="flex flex-col gap-2 rounded-card border border-rule bg-card p-5">
      <StarsLine rating={review.rating} />
      {review.title ? <p className="font-semibold">{review.title}</p> : null}
      {review.body ? <p className="whitespace-pre-line">{review.body}</p> : null}
      <p className="text-[0.9375rem] text-ink-soft">
        {review.authorName}, {formatDate(review.createdAt, { withTime: false })}
      </p>
    </li>
  );
}
