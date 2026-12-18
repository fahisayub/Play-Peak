import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Capped at 1200px and centred; side padding 16 on phones, 24 on tablets, 32 on desktops (docs/DESIGN.md section 4). */
export function Container({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('mx-auto w-full max-w-[1200px] px-4 md:px-6 xl:px-8', className)}
      {...props}
    />
  );
}
