'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

const POSITION = {
  centre:
    'left-1/2 top-1/2 w-[min(440px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-card border-[1.5px] border-ink p-6',
  /** The phone filter sheet: slides up from the bottom (docs/DESIGN.md section 7). */
  sheet:
    'inset-x-0 bottom-0 max-h-[85dvh] w-full overflow-y-auto rounded-t-card border-t-[1.5px] border-ink p-5 animate-sheet-in',
  /** The admin menu on a phone or tablet: slides in from the left. */
  drawer:
    'inset-y-0 left-0 w-[min(300px,85vw)] overflow-y-auto rounded-r-card border-r-[1.5px] border-ink p-5 animate-drawer-in',
} as const;

/**
 * A confirm dialog for destructive actions (centred card) or the phone filter sheet (`position="sheet"`),
 * over a dim layer. Escape and the layer close it.
 */
export function DialogContent({
  className,
  children,
  position = 'centre',
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & { position?: keyof typeof POSITION }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-[var(--pp-scrim)]" />
      <DialogPrimitive.Content
        className={cn('fixed z-50 bg-card shadow-card', POSITION[position], className)}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn('font-heading text-2xl font-bold', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('mt-3', className)} {...props} />;
}

/** @public Used by the confirm dialogs (removing a cart line, deleting a review) from Phase 4. */
export function DialogActions({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('mt-5 flex flex-wrap justify-end gap-3', className)} {...props} />;
}
