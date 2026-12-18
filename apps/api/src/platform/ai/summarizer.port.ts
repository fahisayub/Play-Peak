import type { SummaryDraft } from '@playpeak/shared';

/** One review as the model may see it: stars and words. Never a name, an id, an email or a date (SUM-7). */
export interface ReviewForSummary {
  rating: number;
  title?: string;
  body?: string;
}

export interface SummarizeInput {
  productName: string;
  reviews: ReviewForSummary[];
  /** Set on the one retry: what was wrong with the first answer. */
  reminder?: string;
}

/**
 * Why a summary could not be made.
 * `down`: network, timeout or the service failing. `quota`: too many calls. `rejected`: the service refused
 * the request (wrong key, retired model, bad request): a person must look. `refused`: it answered without
 * usable text (blocked, cut short). `shape`: it answered with something we cannot read.
 */
export type SummarizerFailure = 'down' | 'quota' | 'rejected' | 'refused' | 'shape';

export class SummarizerError extends Error {
  constructor(
    readonly kind: SummarizerFailure,
    reason: string,
  ) {
    super(reason);
    this.name = 'SummarizerError';
  }
}

/** What a writer answers: the draft, and which model wrote it (kept with the summary). */
export interface SummarizerAnswer {
  draft: SummaryDraft;
  model: string;
}

/**
 * Our interface for writing a review summary. Only an adapter knows which service does it (docs/ARCHITECTURE.md §3).
 * An adapter must not put review text or a key in an error, a log or a report.
 */
export interface ReviewSummarizer {
  /** Throws `SummarizerError`. The value checks (`checkSummaryDraft`) are made by the caller, not here. */
  summarize(input: SummarizeInput): Promise<SummarizerAnswer>;
}
