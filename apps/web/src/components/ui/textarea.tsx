import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { FIELD_FOCUS } from './input';

/** The same border and error mark as `Input`, for longer text. */
export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-field border-[1.5px] border-input bg-card px-[14px] py-3 text-ink',
        'placeholder:text-ink-soft disabled:cursor-not-allowed disabled:bg-disabled',
        'aria-[invalid=true]:border-2 aria-[invalid=true]:border-red',
        FIELD_FOCUS,
        className,
      )}
      {...props}
    />
  );
}
