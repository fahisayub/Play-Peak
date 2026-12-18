import { stageFor } from './catalogue-format';
import { cn } from '@/lib/utils';

/** Written out in full so Tailwind sees every class (a built-up name would be missed). */
const STAGE_COLOUR: Record<string, string> = {
  basecamp: 'bg-stage-basecamp',
  trail: 'bg-stage-trail',
  ridge: 'bg-stage-ridge',
  summit: 'bg-stage-summit',
};

/** Always the stage name and the age: "Trail 5+". Stage colours take card-coloured text only (docs/DESIGN.md section 2). */
export function StageBadge({ minAge, className }: { minAge: number; className?: string }) {
  const stage = stageFor(minAge)!;
  return (
    <span
      className={cn(
        'inline-block self-start rounded-full px-3 pb-[4px] pt-[5px] font-heading text-[0.9375rem] font-semibold leading-[1.3] text-card',
        STAGE_COLOUR[stage.key],
        className,
      )}
    >
      {stage.name} {stage.minAge}+
    </span>
  );
}
