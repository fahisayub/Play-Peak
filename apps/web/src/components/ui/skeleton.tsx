import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Outlined, so it shows on paper, and fading between full and half opacity (also under reduced motion). */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-skeleton rounded-field bg-paper-2 outline-1 -outline-offset-1 outline-rule',
        className,
      )}
      {...props}
    />
  );
}
