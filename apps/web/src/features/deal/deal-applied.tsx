import { appliedHeading, savedText } from './deal-copy';
import { DealPeaks } from './deal-peaks';
import type { DealStatus } from './deal-types';

/** The deal is on: what it took off, in the same words the checkout and the order use. */
export function DealApplied({ deal, currency }: { deal: DealStatus; currency: string }) {
  return (
    <section
      aria-label={deal.label}
      className="flex items-start gap-4 rounded-card border border-green bg-card p-4 sm:p-5"
    >
      <DealPeaks filled={2} tone="applied" className="mt-1" />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-xl text-green">{appliedHeading(deal)}</h2>
        <p className="font-semibold">{savedText(deal.savedMinor, currency)}</p>
      </div>
    </section>
  );
}
