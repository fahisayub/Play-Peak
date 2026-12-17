import Link from 'next/link';
import { formatMinor } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/features/catalogue/product-image';
import { StageBadge } from '@/features/catalogue/stage-badge';
import { addButtonLabel, matchText, tileFacts } from './deal-copy';
import type { SuggestionData } from './deal-types';
import { TAP_LINK } from '@/lib/tap-target';

interface SuggestionTileProps {
  suggestion: SuggestionData;
  currency: string;
  adding: boolean;
  disabled: boolean;
  onAdd: () => void;
}

/**
 * One game that goes with the one in the cart, with what it shares and what adding it saves. It is added only
 * when the shopper taps the button, one copy, through the same cart call as everything else (BUN-7).
 */
export function SuggestionTile({
  suggestion,
  currency,
  adding,
  disabled,
  onAdd,
}: SuggestionTileProps) {
  return (
    <li className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-field border border-rule bg-card p-3 sm:grid-cols-1">
      <ProductImage
        src={suggestion.imageUrl}
        alt={suggestion.name}
        sizes="(min-width: 640px) 200px, 88px"
        className="rounded-field"
      />
      <div className="flex min-w-0 flex-col gap-1.5">
        <Link
          href={`/products/${suggestion.slug}`}
          className={`${TAP_LINK} line-clamp-2 font-heading text-lg font-bold leading-tight text-ink`}
        >
          {suggestion.name}
        </Link>
        <StageBadge minAge={suggestion.minAge} />
        <p className="text-[0.9375rem]">{tileFacts(suggestion)}</p>
        <p className="text-[0.9375rem] text-ink-soft">{matchText(suggestion.match)}</p>
        <p className="font-semibold tabular-nums">{formatMinor(suggestion.priceMinor, currency)}</p>
      </div>
      <Button
        type="button"
        variant="secondary"
        className="col-span-2 sm:col-span-1"
        loading={adding}
        disabled={disabled}
        onClick={onAdd}
        aria-label={`${addButtonLabel(suggestion.savingMinor, currency)}: ${suggestion.name}`}
      >
        {addButtonLabel(suggestion.savingMinor, currency)}
      </Button>
    </li>
  );
}
