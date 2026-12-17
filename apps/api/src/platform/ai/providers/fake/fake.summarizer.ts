import type { SummaryDraft } from '@playpeak/shared';
import {
  SummarizerError,
  type ReviewSummarizer,
  type SummarizeInput,
  type SummarizerFailure,
} from '../../summarizer.port';

export interface FakeSummarizer extends ReviewSummarizer {
  /** Every question asked, so a test can see what would have been sent, and how often. */
  calls: SummarizeInput[];
  /** Makes the next question fail the way a service in trouble does. */
  failNext(kind: SummarizerFailure): void;
  /** Makes the next answer this, whatever it is (even something wrong). */
  answerNext(answer: unknown): void;
  /** Holds every answer until `release` is called, so a test can change things mid-call. */
  hold(): { release: () => void };
}

const PRAISE =
  'Customers enjoy this one and say it keeps children busy. Several mention that it is easy to pick up.';
const MIXED = 'Customers have mixed feelings about this one. Several wish it felt better made.';

function invent(input: SummarizeInput): SummaryDraft {
  const worded = input.reviews.filter((review) => review.title || review.body).length;
  if (worded < 2) return { enough: false, text: '', tags: [] };
  const average = input.reviews.reduce((sum, r) => sum + r.rating, 0) / input.reviews.length;
  const happy = average >= 3.5;
  return {
    enough: true,
    text: happy ? PRAISE : MIXED,
    tags: [
      { aspect: 'fun', value: happy ? 'high' : 'mixed', mentions: Math.min(worded, 3) },
      { aspect: 'quality', value: happy ? 'high' : 'low', mentions: 2 },
    ],
  };
}

/** Used by tests and, when `AI_PROVIDERS=fake`, by development. Refused in production. */
export function createFakeSummarizer(): FakeSummarizer {
  const calls: SummarizeInput[] = [];
  let failure: SummarizerFailure | null = null;
  const answers: unknown[] = [];
  let gate: Promise<void> | null = null;
  return {
    calls,
    failNext: (kind) => void (failure = kind),
    answerNext: (answer) => void answers.push(answer),
    hold() {
      let open = () => {};
      gate = new Promise<void>((resolve) => (open = resolve));
      return {
        release: () => {
          gate = null;
          open();
        },
      };
    },
    async summarize(input) {
      calls.push(input);
      if (gate) await gate;
      if (failure) {
        const kind = failure;
        failure = null;
        throw new SummarizerError(kind, 'The fake summary writer was told to fail.');
      }
      return {
        draft: (answers.length ? answers.shift() : invent(input)) as SummaryDraft,
        model: 'fake',
      };
    },
  };
}
