'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FIELD_FOCUS } from './input';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  /** Shown while `value` is empty and no option has an empty value. */
  placeholder?: string;
  id?: string;
  name?: string;
  autoComplete?: string;
  disabled?: boolean;
  'aria-invalid'?: true;
  /** For a select in a table row, where no visible label sits beside it. */
  'aria-label'?: string;
  'aria-describedby'?: string;
}

/** Radix does not allow an empty item value, so an "All" option with value "" travels as this word. */
const EMPTY = '__empty__';
const toInner = (value: string) => (value === '' ? EMPTY : value);
const fromInner = (value: string) => (value === EMPTY ? '' : value);

/**
 * A drop-down that looks like `Input` (52px tall, 1.5px border) and opens a card of options in the site's style,
 * instead of the plain list the browser draws. Keyboard, typing-to-jump and screen readers work as for a native
 * select, and a hidden native select keeps form posting and browser autofill working.
 */
export function Select({ value, onValueChange, options, placeholder, ...field }: SelectProps) {
  const { id, name, autoComplete, disabled, ...aria } = field;
  const hasEmptyOption = options.some((option) => option.value === '');
  return (
    <SelectPrimitive.Root
      value={value === '' && !hasEmptyOption ? '' : toInner(value)}
      onValueChange={(next) => onValueChange(fromInner(next))}
      name={name}
      autoComplete={autoComplete}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        {...aria}
        className={cn(
          'flex min-h-[3.25rem] w-full items-center justify-between gap-2 rounded-field border-[1.5px] border-input bg-card px-[14px] text-left text-ink',
          'data-[placeholder]:text-ink-soft disabled:cursor-not-allowed disabled:bg-disabled',
          'aria-[invalid=true]:border-2 aria-[invalid=true]:border-red',
          FIELD_FOCUS,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDown className="size-5 shrink-0 text-ink-soft" aria-hidden="true" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-field border-[1.5px] border-ink bg-card shadow-card"
        >
          <SelectPrimitive.Viewport className="max-h-[min(320px,var(--radix-select-content-available-height))] p-1.5">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={toInner(option.value)}
                className="flex min-h-11 cursor-pointer whitespace-nowrap items-center justify-between gap-2 rounded-[10px] px-3 text-ink outline-none data-[highlighted]:bg-yellow-tint data-[state=checked]:font-semibold"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <Check className="size-4" aria-hidden="true" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
