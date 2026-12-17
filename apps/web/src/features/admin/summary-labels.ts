import type { AdminSummary } from './admin-types';

/** What each failure code means, in words for the team. The codes are ours; Google's own words are never kept. */
export const FAILURE_WORDS: Record<string, string> = {
  quota: 'Google said the quota is used up. It tries again later.',
  down: 'Google did not answer. It tries again later.',
  rejected: 'Google refused the request. Check the key and the model name in the settings.',
  refused: 'Google gave no usable text. It tries again later.',
  shape: 'Google answered in a form the shop could not accept, twice.',
  daily_limit: "Today's limit of calls is used up. It tries again tomorrow.",
};

export function summaryState(item: AdminSummary): string {
  if (item.hidden) return 'Hidden by the team. Shoppers do not see it.';
  if (!item.summary) return 'Not written yet, or the reviews say too little.';
  if (!item.stillValid)
    return 'Not shown: a review it used was removed or changed. It is rewritten soon.';
  return 'Shown to shoppers.';
}
