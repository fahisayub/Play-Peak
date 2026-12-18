/**
 * Class names written out whole so Tailwind finds them. Stage colours carry card-coloured text only
 * (docs/DESIGN.md section 2).
 */
export const STAGE_TILE: Record<number, { top: string; chosen: string }> = {
  3: { top: 'border-t-stage-basecamp', chosen: 'aria-pressed:bg-stage-basecamp' },
  5: { top: 'border-t-stage-trail', chosen: 'aria-pressed:bg-stage-trail' },
  8: { top: 'border-t-stage-ridge', chosen: 'aria-pressed:bg-stage-ridge' },
  12: { top: 'border-t-stage-summit', chosen: 'aria-pressed:bg-stage-summit' },
};
