import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** A table that scrolls sideways on a phone instead of squeezing its columns (docs/SCREENS.md section 8). */
export function AdminTable({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="relative overflow-x-auto rounded-card border border-rule bg-card">
      <table className="w-full min-w-[640px] border-collapse text-left" aria-label={label}>
        {children}
      </table>
    </div>
  );
}

export const th = 'border-b border-rule px-4 py-3 text-[0.9375rem] font-semibold text-ink-soft';
export const td = 'border-b border-rule px-4 py-3 align-middle last:border-b-0';

export function Cell({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={cn(td, className)}>{children}</td>;
}
