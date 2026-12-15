import { cn } from '@/lib/utils';

/** A torn-paper top edge for a band. The band's colour is given as a fill class, such as `fill-paper-2`. */
export function TornEdge({ className }: { className?: string }) {
  return (
    <svg
      className={cn('absolute inset-x-0 -top-[17px] h-[18px] w-full', className)}
      viewBox="0 0 1200 18"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M0 18V9l70-4 55 7 90-9 60 6 85-7 75 9 100-8 65 5 95-9 80 10 70-6 105 5 60-8 90 7 100-5v16z" />
    </svg>
  );
}
