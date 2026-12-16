import type { ReviewStatus } from '@playpeak/shared';
import type { ReviewRecord } from './review.repository';

/** A published review as the product page shows it. No ids and no account details (REV-3). */
export interface PublicReviewView {
  rating: number;
  title?: string;
  body?: string;
  authorName: string;
  createdAt: string;
}

/** The shopper's own review, with its status so they know it is waiting. */
export interface MyReviewView {
  rating: number;
  title?: string;
  body?: string;
  status: ReviewStatus;
}

export interface AdminReviewView extends PublicReviewView {
  id: string;
  productId: string;
  productName: string;
  status: ReviewStatus;
  version: number;
}

const text = (review: ReviewRecord) => ({
  ...(review.title ? { title: review.title } : {}),
  ...(review.body ? { body: review.body } : {}),
});

export const toPublicView = (review: ReviewRecord): PublicReviewView => ({
  rating: review.rating,
  ...text(review),
  authorName: review.authorName,
  createdAt: review.createdAt.toISOString(),
});

export const toMyView = (review: ReviewRecord): MyReviewView => ({
  rating: review.rating,
  ...text(review),
  status: review.status,
});

export const toAdminReviewView = (review: ReviewRecord, productName: string): AdminReviewView => ({
  ...toPublicView(review),
  id: review.id,
  productId: review.productId,
  productName,
  status: review.status,
  version: review.version,
});
