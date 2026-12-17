import {
  summaryTagLabel,
  summaryTagTone,
  type ReviewSummaryView,
  type SummaryTagView,
} from '@playpeak/shared';
import type { SummaryContent, SummaryRecord } from './summary.repository';

const toTag = (tag: { aspect: string; value: string }): SummaryTagView => ({
  aspect: tag.aspect,
  value: tag.value,
  label: summaryTagLabel(tag.aspect, tag.value),
  tone: summaryTagTone(tag.aspect, tag.value),
});

/** The summary as the product page shows it. No ids, no model, no failure details. */
export const toSummaryView = (content: SummaryContent): ReviewSummaryView => ({
  text: content.text,
  tags: content.tags.map(toTag),
  reviewCount: content.reviewCount,
  updatedAt: content.generatedAt.toISOString(),
});

/** What the team sees: the same, plus whether it is shown and why it may not be. */
export interface AdminSummaryView {
  productId: string;
  productName: string;
  summary: ReviewSummaryView | null;
  model: string | null;
  hidden: boolean;
  /** False when a review it used was removed or edited: it is not shown until rebuilt. */
  stillValid: boolean;
  lastAttemptAt: string | null;
  lastFailure: string | null;
}

export const toAdminSummaryView = (
  record: SummaryRecord,
  productName: string,
  stillValid: boolean,
): AdminSummaryView => ({
  productId: record.productId,
  productName,
  summary: record.content ? toSummaryView(record.content) : null,
  model: record.content?.model ?? null,
  hidden: record.hidden,
  stillValid,
  lastAttemptAt: record.lastAttemptAt?.toISOString() ?? null,
  lastFailure: record.lastFailure,
});
