import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * The one button (docs/DESIGN.md section 5). Primary is yellow and there is one per view. Primary and
 * secondary have a 5px bottom edge that grows on hover and sinks when pressed.
 */
const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 font-semibold no-underline select-none',
    'rounded-control border-[1.5px] min-h-[3.25rem] px-[22px] text-[1.0625rem] leading-none',
    'transition-[transform,box-shadow] duration-[var(--duration-fast)] ease-[var(--ease-out)]',
    'disabled:pointer-events-none aria-disabled:pointer-events-none',
    'disabled:translate-y-0 disabled:bg-disabled disabled:border-disabled disabled:text-ink-soft disabled:shadow-none',
  ],
  {
    variants: {
      variant: {
        primary:
          'mb-[6px] bg-primary border-primary text-primary-foreground shadow-[var(--shadow-press-primary)] ease-[var(--ease-spring)] hover:-translate-y-px hover:shadow-[var(--shadow-hover-primary)] active:translate-y-1 active:shadow-none',
        secondary:
          'mb-[6px] bg-card border-rule text-ink shadow-[var(--shadow-press)] hover:-translate-y-px hover:shadow-[var(--shadow-hover)] active:translate-y-1 active:shadow-none',
        ghost: 'bg-transparent border-transparent text-ink hover:bg-paper-2',
        destructive:
          'mb-[6px] bg-card border-rule text-red shadow-[var(--shadow-press)] hover:-translate-y-px hover:shadow-[var(--shadow-hover)] active:translate-y-1 active:shadow-none',
      },
      size: { default: '', small: 'min-h-11 px-4 text-[0.9375rem]' },
    },
    defaultVariants: { variant: 'secondary', size: 'default' },
  },
);

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Shows a spinner, keeps the width and turns the button off while something is happening. */
  loading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild,
  loading,
  children,
  disabled,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : null}
          {children}
        </>
      )}
    </Component>
  );
}
