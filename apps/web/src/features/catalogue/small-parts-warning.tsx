import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The exact warning text, the same on the product page and the cart (docs/DESIGN.md section 5). */
export const SMALL_PARTS_TEXT = 'Not for children under 3';

/** A quiet note, not an alarm: soft paper surface, ink text and a small info icon. Not shown on cards. */
export function SmallPartsWarning({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        'flex items-center gap-2 rounded-field bg-paper-2 px-3 py-2 text-[0.9375rem] text-ink',
        className,
      )}
    >
      <Info className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
      <span>
        <span className="font-semibold">Small parts.</span> {SMALL_PARTS_TEXT}.
      </span>
    </p>
  );
}
