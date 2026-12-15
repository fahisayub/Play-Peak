import { DEFAULT_CURRENCY } from './limits';

const MINOR_PER_MAJOR = 100;

/** 129900 becomes "₹1,299" (Indian grouping); a part of a rupee shows two places. */
export function formatMinor(minor: number, currency: string = DEFAULT_CURRENCY): string {
  const hasFraction = minor % MINOR_PER_MAJOR !== 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(minor / MINOR_PER_MAJOR);
}

/** "1299.50" or 1299.5 becomes 129950. Returns null for anything that is not a plain amount. */
export function majorToMinor(value: string | number): number | null {
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole = '0', fraction = ''] = text.split('.');
  return Number(whole) * MINOR_PER_MAJOR + Number(fraction.padEnd(2, '0'));
}

export function minorToMajor(minor: number): number {
  return minor / MINOR_PER_MAJOR;
}
