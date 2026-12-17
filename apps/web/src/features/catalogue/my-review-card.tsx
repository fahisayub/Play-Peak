import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { STATUS_WORDS, type MyReview } from './review-types';
import { StarsLine } from './stars-line';

/** The shopper's own review with where it stands, and "Edit" and "Delete". Children hold the confirm. */
export function MyReviewCard({
  review,
  onEdit,
  onDelete,
  children,
}: {
  review: MyReview;
  onEdit: () => void;
  onDelete: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex max-w-[640px] flex-col gap-3 rounded-card border border-ink bg-card p-5">
      <h3 className="text-xl">Your review</h3>
      <StarsLine rating={review.rating} />
      {review.title ? <p className="font-semibold">{review.title}</p> : null}
      {review.body ? <p className="whitespace-pre-line">{review.body}</p> : null}
      <p className="text-[0.9375rem] text-ink-soft">{STATUS_WORDS[review.status]}</p>
      <div className="flex gap-3">
        <Button type="button" size="small" onClick={onEdit}>
          Edit
        </Button>
        <Button type="button" size="small" variant="destructive" onClick={onDelete}>
          Delete
        </Button>
      </div>
      {children}
    </div>
  );
}
