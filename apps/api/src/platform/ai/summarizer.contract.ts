import { checkSummaryDraft } from '@playpeak/shared';
import { describe, expect, it } from 'vitest';
import type { ReviewSummarizer, SummarizeInput } from './summarizer.port';

const REVIEWS: SummarizeInput['reviews'] = [
  {
    rating: 5,
    title: 'Great fun',
    body: 'Our kids play it every weekend and the pieces feel solid.',
  },
  { rating: 4, body: 'Easy to learn, quick to set up, and good value for the price.' },
  { rating: 5, title: 'Loved it', body: 'Fun for the whole family. The box is sturdy.' },
  { rating: 4, body: 'A little loud, but the children asked to play again.' },
];

/** Every ReviewSummarizer adapter must pass this suite (docs/RULES.md §5). */
export function summarizerContract(name: string, create: () => ReviewSummarizer): void {
  describe(`ReviewSummarizer contract: ${name}`, () => {
    it('answers in the shape the shop checks, and the answer passes the checks', async () => {
      const { draft, model } = await create().summarize({
        productName: 'Dig Up',
        reviews: REVIEWS,
      });
      expect(model.length).toBeGreaterThan(0);
      expect(Object.keys(draft).sort()).toEqual(['enough', 'tags', 'text']);
      expect(checkSummaryDraft(draft, REVIEWS.length)).toMatchObject({ ok: true });
    });

    it('copes with several questions at once', async () => {
      const summarizer = create();
      const answers = await Promise.all([
        summarizer.summarize({ productName: 'A', reviews: REVIEWS }),
        summarizer.summarize({ productName: 'B', reviews: REVIEWS }),
      ]);
      expect(answers).toHaveLength(2);
    });
  });
}
