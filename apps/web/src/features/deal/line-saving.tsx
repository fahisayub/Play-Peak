import { formatMinor } from '@playpeak/shared';

/** "Bundle deal −₹120" under a line's total, or nothing when the deal took nothing off it. */
export function LineSaving({
  discountMinor,
  currency,
  label = 'Bundle deal',
}: {
  discountMinor: number;
  currency: string;
  label?: string;
}) {
  if (discountMinor <= 0) return null;
  return (
    <p className="text-[0.9375rem] font-semibold tabular-nums text-green">
      {label} <span aria-hidden="true">&minus;</span>
      <span className="sr-only">minus </span>
      {formatMinor(discountMinor, currency)}
    </p>
  );
}
