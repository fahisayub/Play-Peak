import { formatMinor } from '@playpeak/shared';
import { cn } from '@/lib/utils';
import { wrapRowLabel } from '@/features/gift/gift-copy';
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
  /** What gift wrap adds; 0 or missing when there is none. */
  giftWrapMinor?: number;
}

/**
 * Subtotal, the deal, gift wrap and the total, worded and laid out the same in the cart, at checkout and on every
 * order. With no discount and no wrap only the total shows, as it always did.
 */
export function PriceRows({
  subtotalMinor,
  discountMinor,
  totalMinor,
  currency,
  deal,
  size = 'normal',
  totalLabel = 'Total',
  giftWrapMinor = 0,
}: PriceRowsProps) {
  const money = (minor: number) => formatMinor(minor, currency);
  const large = size === 'large';
  return (
    <dl className="flex flex-col gap-2">
      {discountMinor > 0 || giftWrapMinor > 0 ? (
        <div className="flex items-baseline justify-between gap-3">
          <dt>Subtotal</dt>
          <dd className="tabular-nums">{money(subtotalMinor)}</dd>
        </div>
      ) : null}
      {discountMinor > 0 ? (
        <div className="flex items-baseline justify-between gap-3 font-semibold text-green">
          <dt>{deal ? dealRowLabel(deal.label, deal.percentOff) : 'Bundle deal'}</dt>
          <dd className="whitespace-nowrap tabular-nums">
            <span aria-hidden="true">&minus;</span>
            <span className="sr-only">minus </span>
            {money(discountMinor)}
          </dd>
        </div>
      ) : null}
      {giftWrapMinor > 0 ? (
        <div className="flex items-baseline justify-between gap-3">
          <dt>{wrapRowLabel}</dt>
          <dd className="whitespace-nowrap tabular-nums">
            <span aria-hidden="true">+</span>
            <span className="sr-only">plus </span>
            {money(giftWrapMinor)}
          </dd>
        </div>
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
