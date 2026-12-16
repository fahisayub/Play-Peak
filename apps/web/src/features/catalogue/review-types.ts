import type { ReviewStatus } from '@playpeak/shared';

/** One published review as the product page shows it. */
export interface PublicReview {
  rating: number;
  title?: string;
  body?: string;
  authorName: string;
  createdAt: string;
}

/** The signed-in shopper's own review, with where it stands. */
export interface MyReview {
  rating: number;
  title?: string;
  body?: string;
  status: ReviewStatus;
}

export interface MyReviewState {
  canReview: boolean;
  review: MyReview | null;
}

export const STATUS_WORDS: Record<ReviewStatus, string> = {
  pending: 'Waiting to be checked. It is not shown yet.',
  published: 'Published.',
  rejected: 'Not published.',
};
