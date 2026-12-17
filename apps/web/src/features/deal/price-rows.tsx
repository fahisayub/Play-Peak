import { formatMinor } from '@playpeak/shared';
import { cn } from '@/lib/utils';
import { dealRowLabel } from './deal-copy';

interface PriceRowsProps {
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  currency: string;
  /** The deal's name and percentage, for the discount row. */
  deal?: { label: string; percentOff: number };
  /** The cart's total is set big; checkout and orders use the normal size. */
  size?: 'large' | 'normal';
  totalLabel?: string;
}

/**
 * Subtotal, the deal and the total, worded and laid out the same in the cart, at checkout and on every order.
 * With no discount only the total shows, as it always did.
 */
export function PriceRows({
  subtotalMinor,
  discountMinor,
  totalMinor,
  currency,
  deal,
  size = 'normal',
  totalLabel = 'Total',
}: PriceRowsProps) {
  const money = (minor: number) => formatMinor(minor, currency);
  const large = size === 'large';
  return (
    <dl className="flex flex-col gap-2">
      {discountMinor > 0 ? (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{money(subtotalMinor)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-3 font-semibold text-green">
            <dt>{deal ? dealRowLabel(deal.label, deal.percentOff) : 'Bundle deal'}</dt>
            <dd className="whitespace-nowrap tabular-nums">
              <span aria-hidden="true">&minus;</span>
              <span className="sr-only">minus </span>
              {money(discountMinor)}
            </dd>
          </div>
        </>
      ) : null}
      <div className="flex items-baseline justify-between gap-3">
        <dt className="font-semibold">{totalLabel}</dt>
        <dd className={cn('font-heading font-bold tabular-nums', large ? 'text-3xl' : 'text-xl')}>
          {money(totalMinor)}
        </dd>
      </div>
    </dl>
  );
}
