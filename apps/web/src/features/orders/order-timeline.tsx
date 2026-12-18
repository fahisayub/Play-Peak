import { Check, X } from 'lucide-react';
import { formatDate } from '@playpeak/shared';
import { cn } from '@/lib/utils';
import { timelineFor, type TimelineStep } from './order-status';
import type { OrderData } from './order-types';

function Bead({ step }: { step: TimelineStep }) {
  const cancelled = step.status === 'cancelled';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative z-10 grid size-7 place-items-center rounded-full border-[1.5px] bg-card',
        step.at && !cancelled && 'border-ink bg-primary text-primary-foreground',
        step.at && cancelled && 'border-red bg-red text-card',
        !step.at && 'border-rule',
      )}
    >
      {cancelled && step.at ? (
        <X className="size-4" />
      ) : step.at ? (
        <Check className="size-4" />
      ) : null}
    </span>
  );
}

/**
 * The order's steps as beads on one line, ticked as each is reached (docs/SCREENS.md, Order detail). The line fills
 * up to the latest step. Each date is day and month only, to fit a phone; the full time is in its tooltip. A step still to come has no words under it: only a screen reader is told it is pending.
 */
export function OrderTimeline({ order }: { order: OrderData }) {
  const steps = timelineFor(order);
  const current = steps.reduce((latest, step, index) => (step.at ? index : latest), 0);
  return (
    <ol className="flex" aria-label="Order progress">
      {steps.map((step, index) => {
        const next = steps[index + 1];
        return (
          <li
            key={step.status}
            aria-current={index === current ? 'step' : undefined}
            className="relative flex flex-1 flex-col items-center gap-1.5 text-center"
          >
            {next ? (
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-1/2 top-3 h-[3px] w-full -translate-y-1/2 rounded-full',
                  next.at ? 'bg-ink' : 'bg-rule',
                )}
              />
            ) : null}
            <Bead step={step} />
            <span className={cn('font-semibold', !step.at && 'text-ink-soft')}>{step.label}</span>
            {step.at ? (
              <time
                dateTime={step.at}
                title={formatDate(step.at)}
                className="text-[0.875rem] text-ink-soft"
              >
                {formatDate(step.at, { withTime: false }).replace(/ \d{4}$/, '')}
              </time>
            ) : (
              <span className="sr-only">Not reached yet</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
