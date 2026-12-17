import { Sparkles } from 'lucide-react';
import { formatDate, type ReviewSummaryView } from '@playpeak/shared';
import { SummaryTags } from './summary-tags';

/**
 * "Customers say": what the reviews add up to, written by AI and labelled so (spec 005). The label is real text
 * next to the words it describes. Nothing here moves or updates while it is being read.
 */
export function ReviewSummary({ summary }: { summary: ReviewSummaryView }) {
  return (
    <section
      aria-labelledby="customers-say-heading"
      className="mt-4 flex max-w-[70ch] flex-col gap-3 rounded-card border border-rule bg-paper-2 p-4 sm:p-5"
    >
      <div className="flex items-center gap-2">
        <Sparkles aria-hidden="true" className="size-5 shrink-0 text-blue" />
        <h3 id="customers-say-heading" className="text-xl">
          Customers say
        </h3>
      </div>
      <p>{summary.text}</p>
      <SummaryTags tags={summary.tags} label="What reviewers mention" />
      <p className="text-[0.875rem] text-ink-soft">
        AI-generated from customer reviews. Based on {summary.reviewCount} reviews, updated{' '}
        {formatDate(summary.updatedAt, { withTime: false })}.
      </p>
    </section>
  );
}
