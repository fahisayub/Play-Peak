import { AGE_STAGES } from '@playpeak/shared';
import type { AnalyticsEvent } from './analytics.port';

const LIST = /^\/(products|category\/[^/]+)$/;

/** "3 to 4 players" as a plain label, from the four picker choices. */
function playersLabel(params: URLSearchParams): string | undefined {
  const min = params.get('playersMin');
  const max = params.get('playersMax');
  if (!min) return undefined;
  return max ? (min === max ? min : `${min}-${max}`) : `${min}+`;
}

/** Search and filter events for a list page. Search words are never sent, and the age goes as a stage name. */
function listEvents(params: URLSearchParams): AnalyticsEvent[] {
  const events: AnalyticsEvent[] = [];
  if (params.get('q')) events.push({ name: 'search' });
  const age = Number(params.get('age'));
  const stage = AGE_STAGES.find((candidate) => candidate.minAge === age)?.name;
  const players = playersLabel(params);
  if (stage || players) {
    events.push({ name: 'filter', ...(stage ? { stage } : {}), ...(players ? { players } : {}) });
  }
  return events;
}

/**
 * The events a page address stands for, so the pages themselves need no tracking code
 * (docs/OPERATIONS.md section 7).
 */
export function eventsFor(pathname: string, params: URLSearchParams): AnalyticsEvent[] {
  const product = /^\/products\/([^/]+)$/.exec(pathname)?.[1];
  if (product) return [{ name: 'product_view', product }];
  if (pathname === '/checkout') return [{ name: 'checkout_start' }];
  if (/^\/checkout\/confirmation\/[^/]+$/.test(pathname)) return [{ name: 'order_placed' }];
  return LIST.test(pathname) ? listEvents(params) : [];
}
