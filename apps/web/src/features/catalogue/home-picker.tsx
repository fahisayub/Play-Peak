'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AGE_STAGES, PLAYER_CHOICES } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { listHref } from './list-address';
import { playersChange } from './list-filters';
import { STAGE_TILE } from './stage-style';

/** The four tiles rise left to right like a peak (docs/DESIGN.md section 5). */
const TILE_HEIGHTS = [124, 148, 172, 196];
/** The jagged top edge of a tile, like torn paper. */
const TORN_TOP =
  'polygon(0 34px,18% 16px,31% 24px,52% 0,69% 18px,82% 12px,100% 30px,100% 100%,0 100%)';

function AgeTiles({
  age,
  onChange,
}: {
  age: number | undefined;
  onChange: (age: number | undefined) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">Age</legend>
      <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-4 max-md:items-stretch">
        {AGE_STAGES.map((stage, index) => {
          const tile = STAGE_TILE[stage.minAge]!;
          return (
            <button
              key={stage.key}
              type="button"
              aria-pressed={age === stage.minAge}
              onClick={() => onChange(age === stage.minAge ? undefined : stage.minAge)}
              style={
                {
                  '--h': `${TILE_HEIGHTS[index]! / 16}rem`,
                  clipPath: TORN_TOP,
                } as React.CSSProperties
              }
              className={cn(
                'flex min-h-[8.5rem] flex-col justify-end gap-0.5 border-t-[56px] bg-card p-4 text-left text-ink md:min-h-[var(--h)]',
                '[filter:var(--drop-tile)] transition-transform duration-[var(--duration-fast)] ease-[var(--ease-out)] hover:-translate-y-1',
                'aria-pressed:animate-settle aria-pressed:text-card',
                tile.top,
                tile.chosen,
              )}
            >
              <b className="font-heading text-2xl font-bold leading-[1.15]">{stage.name}</b>
              <span className="text-[1.0625rem] font-semibold">{stage.minAge}+</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function PlayerPills({
  chosen,
  onChange,
}: {
  chosen: string | undefined;
  onChange: (key: string | undefined) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-semibold">Players</legend>
      <div className="flex flex-wrap gap-2">
        {PLAYER_CHOICES.map((choice) => (
          <button
            key={choice.key}
            type="button"
            aria-pressed={chosen === choice.key}
            onClick={() => onChange(chosen === choice.key ? undefined : choice.key)}
            className="inline-flex min-h-12 items-center rounded-full border-[1.5px] border-ink-soft bg-card px-5 font-semibold text-ink aria-pressed:animate-pop aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper"
          >
            {choice.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * "Who's playing?": an age and a number of players, either one optional, then "Show games" goes to the list
 * with the right filters (HOME-1).
 */
export function HomePicker() {
  const [age, setAge] = useState<number>();
  const [players, setPlayers] = useState<string>();
  const choice = PLAYER_CHOICES.find((option) => option.key === players);
  const href = listHref('/products', {
    page: 1,
    ...(age ? { age } : {}),
    ...playersChange(choice),
  });
  return (
    <div className="flex flex-col gap-6">
      <AgeTiles age={age} onChange={setAge} />
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        <PlayerPills chosen={players} onChange={setPlayers} />
        <Button asChild variant="primary" className="max-md:w-full">
          <Link href={href}>Show games</Link>
        </Button>
      </div>
    </div>
  );
}
