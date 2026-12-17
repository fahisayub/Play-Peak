import { z } from 'zod';
import {
  isSummaryPair,
  SUMMARY,
  SUMMARY_ASPECT_IDS,
  SUMMARY_VALUE_IDS,
  type SummaryAspect,
} from './review-summary';

/** What the model sends back. The shape is enforced by Google; the values are checked by us. */
export const summaryDraftSchema = z.object({
  enough: z.boolean(),
  text: z.string(),
  tags: z.array(
    z.object({
      aspect: z.enum(SUMMARY_ASPECT_IDS),
      value: z.enum(SUMMARY_VALUE_IDS),
      mentions: z.number().int(),
    }),
  ),
});

export type SummaryDraft = z.infer<typeof summaryDraftSchema>;

export interface CheckedTag {
  aspect: SummaryAspect;
  value: string;
  mentions: number;
}

export interface CheckedSummary {
  text: string;
  tags: CheckedTag[];
}

/** `summary: null` with `ok: true` means the model said the reviews say too little. */
export type DraftCheck =
  { ok: true; summary: CheckedSummary | null } | { ok: false; reason: string };

const BAD_CHARACTERS = /[<>*_`#[\]\n\r]/;
const LINK = /https?:|www\.|\.com\b|\.in\b|@/i;

function sentenceCount(text: string): number {
  const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  return Array.from(segmenter.segment(text)).filter((part) => part.segment.trim()).length;
}

/** Why the text is not acceptable, or null. The reason is also what the model is reminded of on a retry. */
function textProblem(text: string): string | null {
  if (!text || text.length > SUMMARY.maxTextLength)
    return `Write at most ${SUMMARY.maxTextLength} characters.`;
  const sentences = sentenceCount(text);
  if (sentences < SUMMARY.minSentences || sentences > SUMMARY.maxSentences)
    return `Write ${SUMMARY.minSentences} or ${SUMMARY.maxSentences} sentences.`;
  if (/\d/.test(text)) return 'Use no digits and no numbers: say "some" or "several".';
  if (BAD_CHARACTERS.test(text)) return 'Use plain text only: no markup, symbols or line breaks.';
  if (LINK.test(text)) return 'Do not include links or addresses.';
  return null;
}

const order = (aspect: string) => SUMMARY_ASPECT_IDS.indexOf(aspect as SummaryAspect);

function tagProblem(tags: SummaryDraft['tags'], reviewCount: number): string | null {
  const seen = new Set<string>();
  for (const tag of tags) {
    if (!isSummaryPair(tag.aspect, tag.value))
      return `"${tag.value}" does not fit "${tag.aspect}".`;
    if (seen.has(tag.aspect)) return `Use "${tag.aspect}" only once.`;
    seen.add(tag.aspect);
    if (tag.mentions > reviewCount) return 'A tag cannot have more reviews than were given.';
  }
  return null;
}

/** The only door between the model's answer and the shop. Anything doubtful is refused (SUM-8). */
export function checkSummaryDraft(raw: unknown, reviewCount: number): DraftCheck {
  const parsed = summaryDraftSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: 'Answer in the requested JSON shape.' };
  const draft = parsed.data;
  if (!draft.enough) return { ok: true, summary: null };
  const text = draft.text.trim();
  const problem = textProblem(text) ?? tagProblem(draft.tags, reviewCount);
  if (problem) return { ok: false, reason: problem };
  const tags = draft.tags
    .filter((tag) => tag.mentions >= SUMMARY.minMentions)
    .sort((a, b) => b.mentions - a.mentions || order(a.aspect) - order(b.aspect))
    .slice(0, SUMMARY.maxTags);
  return { ok: true, summary: { text, tags } };
}
