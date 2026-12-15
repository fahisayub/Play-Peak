import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** 52px tall, 1.5px border. The red 2px border marks an error (the message sits below it). */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-[52px] w-full rounded-field border-[1.5px] border-input bg-card px-[14px] text-ink',
        'placeholder:text-ink-soft disabled:cursor-not-allowed disabled:bg-disabled',
        'aria-[invalid=true]:border-2 aria-[invalid=true]:border-red',
        className,
      )}
      {...props}
    />
  );
}
