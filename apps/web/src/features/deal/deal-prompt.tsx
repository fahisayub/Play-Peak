import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CATEGORY_PATH, ENDED_TEXT, progressText, PROMPT_HEADING } from './deal-copy';
import { DealPeaks } from './deal-peaks';
import type { DealStatus, SuggestionData, SuggestionsData } from './deal-types';
import { SuggestionTile } from './suggestion-tile';

interface DealPromptProps {
  deal: DealStatus;
  /** Null while they load, or when they could not be loaded: the prompt still says what to do. */
  suggestions: SuggestionsData | null;
  currency: string;
  /** The game being added right now, if any. */
  addingId: string | null;
  /** True while any cart change is in progress. */
  busy: boolean;
  /** The deal just ended because a game was removed. */
  ended: boolean;
  onAdd: (suggestion: SuggestionData) => void;
}

/**
 * One board game in the cart: the deal's progress, what is missing, and games that go with it (spec 003).
 * Calm on purpose: no timer, no scarcity, nothing added without a tap.
 */
export function DealPrompt({
  deal,
  suggestions,
  currency,
  addingId,
  busy,
  ended,
  onAdd,
}: DealPromptProps) {
  const items = suggestions?.items ?? [];
  return (
    <section
      aria-labelledby="deal-prompt-heading"
      className="flex flex-col gap-4 rounded-card border border-rule bg-yellow-tint p-4 sm:p-5"
    >
      <div className="flex items-start gap-4">
        <DealPeaks filled={1} tone="on-the-way" className="mt-1" />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="deal-prompt-heading" className="text-xl">
            {PROMPT_HEADING}
          </h2>
          <p>{progressText(deal)}</p>
          {ended ? <p className="font-semibold">{ENDED_TEXT}</p> : null}
        </div>
      </div>
      {items.length > 0 && suggestions?.forName ? (
        <div className="flex flex-col gap-3">
          <h3 className="text-lg">Plays well with {suggestions.forName}</h3>
          <p className="text-[0.9375rem]">
            Board games that share its age group or player count. Each one says which.
          </p>
          <ul className="grid gap-3 sm:grid-cols-3">
            {items.map((suggestion) => (
              <SuggestionTile
                key={suggestion.id}
                suggestion={suggestion}
                currency={currency}
                adding={addingId === suggestion.id}
                disabled={busy}
                onAdd={() => onAdd(suggestion)}
              />
            ))}
          </ul>
        </div>
      ) : null}
      <Button asChild variant="secondary" className="self-start">
        <Link href={CATEGORY_PATH}>See all board games</Link>
      </Button>
    </section>
  );
}
