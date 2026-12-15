import { Check } from 'lucide-react';
import { formatDate } from '@playpeak/shared';
import { cn } from '@/lib/utils';
import { timelineFor } from './order-status';
import type { OrderData } from './order-types';

/** Each step with the time it happened; steps still to come are dimmed (SCREENS.md, Order detail). */
export function OrderTimeline({ order }: { order: OrderData }) {
  return (
    <ol className="flex flex-col gap-3" aria-label="Order progress">
      {timelineFor(order).map((step) => (
        <li
          key={step.status}
          className={cn('flex items-center gap-3', !step.at && 'text-ink-soft')}
        >
          <span
            aria-hidden="true"
            className={cn(
              'grid size-7 place-items-center rounded-full border-[1.5px]',
              step.at ? 'border-ink bg-primary text-primary-foreground' : 'border-rule',
            )}
          >
            {step.at ? <Check className="size-4" /> : null}
          </span>
          <span className="font-semibold">{step.label}</span>
          <span className="text-[15px]">{step.at ? formatDate(step.at) : 'Not yet'}</span>
        </li>
      ))}
    </ol>
  );
}
