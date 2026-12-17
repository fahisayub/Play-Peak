/** The one deal the shop runs. Changing or switching it off is an edit here and a deploy (spec 003, Q71). */
export const BUNDLE_DEAL = {
  id: 'bundle-board-games',
  label: 'Bundle deal',
  categorySlug: 'board-games',
  minUnits: 2,
  percentOff: 10,
} as const;

/** One cart line as the deal sees it. Lines that cannot be bought are left out by the caller. */
export interface DealLine {
  productId: string;
  unitPriceMinor: number;
  quantity: number;
  eligible: boolean;
}

/** Whether the deal applies and how close the cart is to it. */
export interface DealStatus {
  id: string;
  label: string;
  percentOff: number;
  eligibleUnits: number;
  minUnits: number;
  applied: boolean;
  savedMinor: number;
}

/** What an order keeps of a deal it was paid with, so later changes to the deal never alter it. */
export interface DealCopy {
  id: string;
  label: string;
  percentOff: number;
  amountMinor: number;
}

export interface DealPrice {
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  /** The discount on each line, by product id. Lines with none are absent. */
  lineDiscounts: Record<string, number>;
  deal: DealStatus;
}

const lineSubtotal = (line: DealLine) => line.unitPriceMinor * line.quantity;
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** The percentage of an amount in whole paise, rounded half up once, so there is never a fraction of a paisa. */
export function percentOfMinor(amountMinor: number, percent: number): number {
  return Math.floor((amountMinor * percent + 50) / 100);
}

/**
 * Shares the discount back to the lines in proportion to what each costs. Every line gets its whole-paise share,
 * and the paise left over go to the lines with the biggest remainders (ties to the lower product id), so the
 * shares add up to the discount exactly.
 */
export function shareDiscount(
  lines: readonly DealLine[],
  discountMinor: number,
): Record<string, number> {
  const base = sum(lines.map(lineSubtotal));
  if (discountMinor <= 0 || base <= 0) return {};
  const parts = lines.map((line) => {
    const exact = discountMinor * lineSubtotal(line);
    return { id: line.productId, share: Math.floor(exact / base), rest: exact % base };
  });
  let left = discountMinor - sum(parts.map((part) => part.share));
  const byRest = [...parts].sort((a, b) => b.rest - a.rest || a.id.localeCompare(b.id));
  for (const part of byRest) {
    if (left <= 0) break;
    part.share += 1;
    left -= 1;
  }
  return Object.fromEntries(parts.filter((part) => part.share > 0).map((p) => [p.id, p.share]));
}

/** Prices a cart: the subtotal, what the deal takes off, and what is to pay. Pure and whole paise only. */
export function priceBundleDeal(lines: readonly DealLine[]): DealPrice {
  const eligible = lines.filter((line) => line.eligible);
  const eligibleUnits = sum(eligible.map((line) => line.quantity));
  const applied = eligibleUnits >= BUNDLE_DEAL.minUnits;
  const subtotalMinor = sum(lines.map(lineSubtotal));
  const discountMinor = applied
    ? percentOfMinor(sum(eligible.map(lineSubtotal)), BUNDLE_DEAL.percentOff)
    : 0;
  return {
    subtotalMinor,
    discountMinor,
    totalMinor: subtotalMinor - discountMinor,
    lineDiscounts: applied ? shareDiscount(eligible, discountMinor) : {},
    deal: {
      id: BUNDLE_DEAL.id,
      label: BUNDLE_DEAL.label,
      percentOff: BUNDLE_DEAL.percentOff,
      eligibleUnits,
      minUnits: BUNDLE_DEAL.minUnits,
      applied,
      savedMinor: discountMinor,
    },
  };
}

/** What one more unit of an eligible game would save: the difference the deal makes to this cart. */
export function savingIfAdded(lines: readonly DealLine[], unitPriceMinor: number): number {
  const extra: DealLine = { productId: '~added', unitPriceMinor, quantity: 1, eligible: true };
  return priceBundleDeal([...lines, extra]).discountMinor - priceBundleDeal(lines).discountMinor;
}
