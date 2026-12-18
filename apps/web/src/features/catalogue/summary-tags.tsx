import { Check, CircleAlert, Minus } from 'lucide-react';
import type { SummaryTagView, SummaryTone } from '@playpeak/shared';

const ICON = { good: Check, neutral: Minus, watch: CircleAlert } as const;
const ICON_COLOUR: Record<SummaryTone, string> = {
  good: 'text-green',
  neutral: 'text-ink-soft',
  watch: 'text-red',
};

/** The tags as chips: an icon and the words, never colour alone (docs/DESIGN.md, Customers say). */
export function SummaryTags({ tags, label }: { tags: SummaryTagView[]; label: string }) {
  if (tags.length === 0) return null;
  return (
    <ul aria-label={label} className="flex flex-wrap gap-2">
      {tags.map((tag) => {
        const Icon = ICON[tag.tone];
        return (
          <li
            key={tag.aspect}
            className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-card px-3 py-1 text-[0.9375rem] font-semibold"
          >
            <Icon aria-hidden="true" className={`size-4 shrink-0 ${ICON_COLOUR[tag.tone]}`} />
            {tag.label}
          </li>
        );
      })}
    </ul>
  );
}
