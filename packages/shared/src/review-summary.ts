/**
 * The "Customers say" summary (spec 005): what may appear in it, in words we choose.
 * The AI picks ids from these lists; people only ever read the labels below.
 */
export const SUMMARY = {
  /** Published reviews with words needed before a summary exists (Q86). */
  minReviews: 3,
  /** The newest this many are sent to the model. */
  maxReviewsSent: 40,
  maxTags: 4,
  /** A tag needs this many reviews behind it (Q87). */
  minMentions: 2,
  minSentences: 2,
  maxSentences: 3,
  maxTextLength: 320,
} as const;

export type SummaryTone = 'good' | 'neutral' | 'watch';

interface AspectEntry {
  label: string;
  values: Record<string, { label: string; tone: SummaryTone }>;
}

const rating = (best: string, worst: string) => ({
  [best]: { label: best, tone: 'good' as const },
  mixed: { label: 'mixed', tone: 'neutral' as const },
  [worst]: { label: worst, tone: 'watch' as const },
});

/** In the order tags are shown when two have the same support. */
export const SUMMARY_ASPECTS = {
  fun: { label: 'Fun', values: rating('high', 'low') },
  quality: { label: 'Quality', values: rating('high', 'low') },
  value: { label: 'Value', values: rating('good', 'poor') },
  rules: { label: 'Rules', values: rating('easy', 'confusing') },
  setup: { label: 'Setup', values: rating('quick', 'fiddly') },
  durability: { label: 'Durability', values: rating('sturdy', 'fragile') },
  age: {
    label: 'Age fit',
    values: {
      right: { label: 'right', tone: 'good' },
      older: { label: 'better for older kids', tone: 'neutral' },
      younger: { label: 'better for younger kids', tone: 'neutral' },
    },
  },
} as const satisfies Record<string, AspectEntry>;

export type SummaryAspect = keyof typeof SUMMARY_ASPECTS;

export const SUMMARY_ASPECT_IDS = Object.keys(SUMMARY_ASPECTS) as [
  SummaryAspect,
  ...SummaryAspect[],
];

/** Every value id of every aspect, once. The model's answer is limited to these; pairs are checked by us. */
export const SUMMARY_VALUE_IDS = [
  ...new Set(Object.values(SUMMARY_ASPECTS).flatMap((aspect) => Object.keys(aspect.values))),
] as [string, ...string[]];

const entryOf = (aspect: string, value: string) =>
  (SUMMARY_ASPECTS as Record<string, AspectEntry | undefined>)[aspect]?.values[value];

export const isSummaryPair = (aspect: string, value: string): boolean =>
  entryOf(aspect, value) !== undefined;

/** "Rules: confusing". */
export function summaryTagLabel(aspect: string, value: string): string {
  const entry = entryOf(aspect, value);
  const name = (SUMMARY_ASPECTS as Record<string, AspectEntry | undefined>)[aspect]?.label;
  return entry && name ? `${name}: ${entry.label}` : '';
}

export const summaryTagTone = (aspect: string, value: string): SummaryTone =>
  entryOf(aspect, value)?.tone ?? 'neutral';

/** One tag as the product page shows it. */
export interface SummaryTagView {
  aspect: string;
  value: string;
  label: string;
  tone: SummaryTone;
}

/** The summary as the product page shows it (docs/API.md, spec 005). */
export interface ReviewSummaryView {
  text: string;
  tags: SummaryTagView[];
  /** How many reviews it was written from. */
  reviewCount: number;
  /** When it was written, as an ISO date. */
  updatedAt: string;
}
