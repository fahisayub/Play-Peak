import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Typing in a field turns its border ink instead of drawing a blue ring (DECISIONS 134). An error keeps its red border. */
export const FIELD_FOCUS =
  'focus-visible:outline-none focus-visible:not-aria-[invalid=true]:border-ink';

/** 52px tall, 1.5px border. The red 2px border marks an error (the message sits below it). */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'min-h-[3.25rem] w-full rounded-field border-[1.5px] border-input bg-card px-[14px] text-ink',
        'placeholder:text-ink-soft disabled:cursor-not-allowed disabled:bg-disabled',
        'aria-[invalid=true]:border-2 aria-[invalid=true]:border-red',
        FIELD_FOCUS,
        className,
      )}
      {...props}
    />
  );
}
