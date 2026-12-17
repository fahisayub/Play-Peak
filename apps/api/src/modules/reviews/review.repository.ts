import type { ReviewStatus } from '@playpeak/shared';
import type { TransactionHandle } from '../../platform/database/database.port';

export interface ReviewRecord {
  id: string;
  productId: string;
  userId: string;
  orderId: string;
  rating: number;
  title?: string;
  body?: string;
  authorName: string;
  status: ReviewStatus;
  version: number;
  createdAt: Date;
}

export interface ReviewContent {
  rating: number;
  title?: string;
  body?: string;
}

export interface SavedReview {
  review: ReviewRecord;
  /** What it was before this save, or null when it is new. The totals are adjusted from it. */
  before: ReviewRecord | null;
}

export type Moderated =
  | { outcome: 'saved'; review: ReviewRecord; before: ReviewRecord }
  | { outcome: 'stale' }
  | { outcome: 'not_found' };

export interface ReviewRepository {
  findMine(userId: string, productId: string): Promise<ReviewRecord | null>;
  /** Creates the review, or replaces this person's earlier one, which goes back to `pending` (REV-1, REV-2). */
  saveMine(
    who: { userId: string; productId: string; orderId: string; authorName: string },
    content: ReviewContent,
    tx: TransactionHandle,
  ): Promise<SavedReview>;
  /** Returns the review it removed, or null if there was none. */
  deleteMine(
    userId: string,
    productId: string,
    tx: TransactionHandle,
  ): Promise<ReviewRecord | null>;
  /** Every review this person wrote, removed, for closing an account (ACC-2). */
  deleteAllOf(userId: string, tx: TransactionHandle): Promise<ReviewRecord[]>;
  /** Published only, newest first. */
  listPublished(
    productId: string,
    paging: { page: number; pageSize: number },
  ): Promise<{ items: ReviewRecord[]; total: number }>;
  /** The newest published reviews that have a title or text, for the summary (spec 005). */
  listForSummary(productId: string, limit: number): Promise<ReviewRecord[]>;
  /** Of these review ids, the ones still published, with their versions. An edited review is not among them. */
  stillPublished(ids: string[]): Promise<Map<string, number>>;
  /** `pending` is oldest first, so the longest wait is answered first; the others are newest first. */
  listForAdmin(input: {
    status: ReviewStatus;
    cursor?: string;
    limit: number;
  }): Promise<{ items: ReviewRecord[]; nextCursor: string | null }>;
  /** Sets the status only if the stored version is still `version` (Q22). */
  moderate(
    change: {
      id: string;
      version: number;
      status: 'published' | 'rejected';
      adminId: string;
      at: Date;
    },
    tx: TransactionHandle,
  ): Promise<Moderated>;
}
