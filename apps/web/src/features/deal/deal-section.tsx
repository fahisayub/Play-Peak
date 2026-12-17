import { ENDED_TEXT, savedText } from './deal-copy';
import { DealApplied } from './deal-applied';
import { DealPrompt } from './deal-prompt';
import type { DealStatus, SuggestionData, SuggestionsData } from './deal-types';

interface DealSectionProps {
  deal: DealStatus | undefined;
  suggestions: SuggestionsData | null;
  currency: string;
  addingId: string | null;
  busy: boolean;
  ended: boolean;
  onAdd: (suggestion: SuggestionData) => void;
}

/** What a screen reader hears when the deal turns on or off, without the page moving focus. */
function announcement(deal: DealStatus, ended: boolean, currency: string): string {
  if (deal.applied) return `The deal now applies. ${savedText(deal.savedMinor, currency)}`;
  return ended ? 'The deal no longer applies.' : '';
}

/**
 * The cart's deal block, under the lines: the applied strip when the deal is on, the prompt with suggestions when
 * the cart holds one board game, a short notice when a removal ended it, and nothing otherwise. The cart does not
 * nag a shopper who has no board games (spec 003).
 */
export function DealSection({ deal, ...rest }: DealSectionProps) {
  if (!deal) return null;
  const { currency, ended } = rest;
  let block = null;
  if (deal.applied) block = <DealApplied deal={deal} currency={currency} />;
  else if (deal.eligibleUnits === 1) block = <DealPrompt deal={deal} {...rest} />;
  else if (ended) {
    block = (
      <p className="rounded-card border border-rule bg-card p-4 font-semibold">{ENDED_TEXT}</p>
    );
  }
  return (
    <>
      <p className="sr-only" role="status">
        {announcement(deal, ended, currency)}
      </p>
      {block}
    </>
  );
}
