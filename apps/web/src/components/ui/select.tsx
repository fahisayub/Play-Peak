import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** A native select, so phones show their own picker. Looks like `Input` (52px tall, 1.5px border). */
export function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select
        className={cn(
          'h-[52px] w-full appearance-none rounded-field border-[1.5px] border-input bg-card pl-[14px] pr-11 text-ink',
          'disabled:cursor-not-allowed disabled:bg-disabled',
          'aria-[invalid=true]:border-2 aria-[invalid=true]:border-red',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-ink-soft"
        aria-hidden="true"
      />
    </div>
  );
}
