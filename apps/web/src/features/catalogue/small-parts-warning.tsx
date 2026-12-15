import { TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The exact warning text, the same on the card, the product page and the cart (DESIGN.md section 5). */
export const SMALL_PARTS_TEXT = 'Not for children under 3';

export function SmallPartsWarning({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        'flex items-center gap-2 rounded-field border-[1.5px] border-coral bg-pink-tint px-2.5 py-2 text-[15px] font-semibold leading-[1.35] text-ink max-md:items-start max-md:text-[14px]',
        className,
      )}
    >
      <TriangleAlert className="size-5 shrink-0 max-md:size-4" aria-hidden="true" />
      {SMALL_PARTS_TEXT}
    </p>
  );
}
