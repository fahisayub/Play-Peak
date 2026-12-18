import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { formatMinor, STOCK_HOLD_MINUTES } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { ProductImage } from '@/features/catalogue/product-image';
import { QuantityStepper } from '@/features/catalogue/quantity-stepper';
import { SmallPartsWarning } from '@/features/catalogue/small-parts-warning';
import { LineSaving } from '@/features/deal/line-saving';
import { cn } from '@/lib/utils';
import type { CartLineData } from './cart-types';
import { mostFor } from './use-cart-actions';
import { TAP_LINK } from '@/lib/tap-target';

interface CartLineProps {
  line: CartLineData;
  currency: string;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}

/** There is stock, but other shoppers are paying for it right now (spec 007, RZP-16). */
function Reserved({ free }: { free: number }) {
  return (
    <p className="font-semibold text-red" role="status">
      {free < 1
        ? `Someone else is paying for the last one. If they don't finish, it will be available again within ${STOCK_HOLD_MINUTES} minutes.`
        : `Only ${free} free right now, because someone else is paying for the rest. Choose fewer, or try again in ${STOCK_HOLD_MINUTES} minutes.`}
    </p>
  );
}

/** What is wrong with this line, in words (docs/SCREENS.md, Cart). */
function Problems({ line, currency }: { line: CartLineData; currency: string }) {
  if (line.problems.includes('UNAVAILABLE')) {
    return (
      <p className="font-semibold text-red" role="status">
        Out of stock. This game is not available now. Remove it to check out.
      </p>
    );
  }
  return (
    <>
      {line.problems.includes('PRICE_CHANGED') ? (
        <p className="font-semibold" role="status">
          The price changed from {formatMinor(line.priceSeenMinor, currency)} to{' '}
          {formatMinor(line.priceMinor, currency)}.
        </p>
      ) : null}
      {line.problems.includes('NOT_ENOUGH_STOCK') ? (
        <p className="font-semibold text-red" role="status">
          Only {line.stock} left. Choose fewer.
        </p>
      ) : null}
      {line.problems.includes('RESERVED') ? <Reserved free={line.stock} /> : null}
    </>
  );
}

export function CartLine({ line, currency, busy, onQuantity, onRemove }: CartLineProps) {
  const unavailable = line.problems.includes('UNAVAILABLE');
  return (
    <li
      className={cn(
        'grid grid-cols-[88px_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-card border border-rule bg-card p-4 sm:grid-cols-[112px_minmax(0,1fr)]',
        unavailable && 'opacity-60',
      )}
      aria-busy={busy || undefined}
    >
      <ProductImage
        src={line.imageUrl}
        alt={line.name}
        sizes="(min-width: 768px) 120px, 88px"
        className="rounded-field"
      />
      <div className="flex min-w-0 flex-col gap-2">
        <Link
          href={`/products/${line.slug}`}
          className={`${TAP_LINK} font-heading text-xl font-bold text-ink`}
        >
          {line.name}
        </Link>
        <p>{formatMinor(line.priceMinor, currency)} each</p>
        <Problems line={line} currency={currency} />
        {line.hasSmallParts ? <SmallPartsWarning className="self-start" /> : null}
      </div>
      <div className="col-span-2 flex flex-wrap items-center justify-between gap-3">
        {unavailable || mostFor(line) < 1 ? (
          <span />
        ) : (
          <div className={cn(busy && 'pointer-events-none opacity-60')}>
            <QuantityStepper value={line.quantity} max={mostFor(line)} onChange={onQuantity} />
          </div>
        )}
        <div className="text-right">
          <p className="font-heading text-xl font-bold tabular-nums">
            {unavailable ? '' : formatMinor(line.lineTotalMinor, currency)}
          </p>
          <LineSaving discountMinor={line.discountMinor} currency={currency} />
        </div>
        <Button type="button" variant="ghost" size="small" onClick={onRemove} disabled={busy}>
          <Trash2 className="size-5" aria-hidden="true" />
          Remove
        </Button>
      </div>
    </li>
  );
}
