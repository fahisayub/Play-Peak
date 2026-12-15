'use client';

import { Minus, Plus } from 'lucide-react';

interface QuantityStepperProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
}

const step =
  'grid size-12 place-items-center bg-transparent text-ink disabled:cursor-not-allowed disabled:text-rule';

/** Quantity with minus and plus. It cannot go below 1 or above the most that can be bought. The number bumps when it changes. */
export function QuantityStepper({ value, max, onChange }: QuantityStepperProps) {
  return (
    <div
      className="inline-flex items-center rounded-field border-[1.5px] border-ink-soft bg-card"
      role="group"
      aria-label="Quantity"
    >
      <button
        type="button"
        className={step}
        aria-label="One fewer"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-5" aria-hidden="true" />
      </button>
      <output
        key={value}
        aria-live="polite"
        className="min-w-8 animate-pop text-center font-semibold tabular-nums"
      >
        {value}
      </output>
      <button
        type="button"
        className={step}
        aria-label="One more"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
