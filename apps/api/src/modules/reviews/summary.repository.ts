import type { CheckedTag } from '@playpeak/shared';

/** What a summary is, once written. */
export interface SummaryContent {
  text: string;
  tags: CheckedTag[];
  /** How many reviews it was written from. */
  reviewCount: number;
  /** The product's published rating count when it was written; a change means it may be out of date. */
  ratingCount: number;
  /** The reviews it used, each as `id:version`, so an edited or removed one is noticed (SUM-5). */
  sources: string[];
  model: string;
  generatedAt: Date;
}

/** One per product. It exists as soon as the first attempt is claimed, so the pause between attempts holds. */
export interface SummaryRecord {
  productId: string;
  content: SummaryContent | null;
  hidden: boolean;
  lastAttemptAt: Date | null;
  /** A short code of ours (`quota`, `down`, ...), never Google's words. */
  lastFailure: string | null;
}

export type Claim = { claimed: true } | { claimed: false; retryAfterMs: number };

export interface SummaryRepository {
  find(productId: string): Promise<SummaryRecord | null>;
  /** Every product that has a summary or a hidden mark, for the admin screen. */
  listForAdmin(): Promise<SummaryRecord[]>;
  /**
   * Starts an attempt only if the last one was at least `minGapMs` ago, as one step, so two servers or two
   * clicks cannot both start (SUM-4). `at` becomes the attempt's mark.
   */
  claimAttempt(productId: string, at: Date, minGapMs: number): Promise<Claim>;
  /** Saves the result, but only if no newer attempt has started since `at`. Returns whether it saved. */
  saveContent(productId: string, content: SummaryContent, at: Date): Promise<boolean>;
  /** Removes the written summary (too few reviews, or the model said they say too little). */
  clearContent(productId: string, at: Date): Promise<void>;
  recordFailure(productId: string, code: string): Promise<void>;
  setHidden(productId: string, hidden: boolean, who: { adminId: string; at: Date }): Promise<void>;
  /** Counts one call against the day's allowance. False when the allowance is used up (SUM-4). */
  takeDailyCall(day: string, limit: number): Promise<boolean>;
}
