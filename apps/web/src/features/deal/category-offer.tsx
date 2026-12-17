import { DealPeaks } from './deal-peaks';
import { OFFER_LEAD, OFFER_REST } from './deal-copy';

/** The one line under the board games heading: the offer, said once and plainly. */
export function CategoryOffer() {
  return (
    <p className="mt-3 flex max-w-[60ch] items-center gap-3 rounded-field bg-yellow-tint px-3 py-2">
      <DealPeaks filled={1} tone="on-the-way" className="h-6 w-[44px]" />
      <span>
        <span className="font-semibold">{OFFER_LEAD}</span> {OFFER_REST}
      </span>
    </p>
  );
}
