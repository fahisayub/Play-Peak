import { DEFAULT_TIME_ZONE } from './limits';

interface FormatOptions {
  timeZone?: string;
  withTime?: boolean;
}

/**
 * The one way dates are shown, always in an explicit time zone so the server and
 * the browser print the same text: "14 Dec 2026, 11:30 am".
 */
export function formatDate(value: Date | string, options: FormatOptions = {}): string {
  const { timeZone = DEFAULT_TIME_ZONE, withTime = true } = options;
  const date = typeof value === 'string' ? new Date(value) : value;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}),
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const day = `${get('day')} ${get('month')} ${get('year')}`;
  if (!withTime) return day;
  return `${day}, ${get('hour')}:${get('minute')} ${get('dayPeriod').toLowerCase()}`;
}
