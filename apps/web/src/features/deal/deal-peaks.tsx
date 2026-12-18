import { cn } from '@/lib/utils';

interface DealPeaksProps {
  /** How many of the two peaks are filled. */
  filled: 0 | 1 | 2;
  /** Green once the deal applies, the brand yellow while the shopper is on the way. */
  tone: 'on-the-way' | 'applied';
  className?: string;
}

const PEAKS = [
  { id: 'first', points: '2,28 16,6 30,28' },
  { id: 'second', points: '24,28 40,2 56,28' },
] as const;

/**
 * Two small peaks that fill as the cart nears the deal. Decoration only: the words beside them carry the meaning,
 * so they are hidden from screen readers (docs/DESIGN.md, Bundle deal). Nothing moves; the fill is a plain colour change.
 */
export function DealPeaks({ filled, tone, className }: DealPeaksProps) {
  const fill = tone === 'applied' ? 'fill-green stroke-green' : 'fill-yellow stroke-ink';
  return (
    <svg
      viewBox="0 0 58 30"
      className={cn('h-8 w-[58px] shrink-0', className)}
      aria-hidden="true"
      focusable="false"
    >
      {PEAKS.map((peak, index) => (
        <polygon
          key={peak.id}
          points={peak.points}
          strokeWidth="2"
          strokeLinejoin="round"
          className={index < filled ? fill : 'fill-none stroke-ink-soft'}
          strokeDasharray={index < filled ? undefined : '3 3'}
        />
      ))}
    </svg>
  );
}
