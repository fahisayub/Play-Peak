import { checkSummaryDraft, type CheckedSummary } from '@playpeak/shared';
import {
  SummarizerError,
  type ReviewForSummary,
  type ReviewSummarizer,
} from '../../platform/ai/summarizer.port';
import type { ReviewRecord } from './review.repository';

const SHAPE_REMINDER = 'Answer in the requested JSON shape.';

/** Only stars and words leave the shop: no name, id, order or date (SUM-7). */
export const toSummaryInput = (review: ReviewRecord): ReviewForSummary => ({
  rating: review.rating,
  ...(review.title ? { title: review.title } : {}),
  ...(review.body ? { body: review.body } : {}),
});

/** A review as the summary remembers it: its id and version, so an edit or removal is noticed. */
export const sourceKey = (review: { id: string; version: number }): string =>
  `${review.id}:${review.version}`;

export interface Written {
  /** `null` when the model said the reviews say too little. */
  summary: CheckedSummary | null;
  model: string;
}

/**
 * Asks the writer and checks the answer. One retry, with the reason, if the shape or the values are wrong
 * (SUM-8); after that the failure is `shape`. Failures of the service itself are thrown at once.
 */
export async function writeSummary(
  writer: ReviewSummarizer,
  input: { productName: string; reviews: ReviewForSummary[] },
): Promise<Written> {
  let reminder: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { draft, model } = await writer.summarize({
        ...input,
        ...(reminder ? { reminder } : {}),
      });
      const checked = checkSummaryDraft(draft, input.reviews.length);
      if (checked.ok) return { summary: checked.summary, model };
      reminder = checked.reason;
    } catch (error) {
      if (!(error instanceof SummarizerError) || error.kind !== 'shape') throw error;
      reminder = SHAPE_REMINDER;
    }
  }
  throw new SummarizerError('shape', 'The answer failed the checks twice.');
}
