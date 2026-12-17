import Link from 'next/link';
import { AGE_STAGES, PLAYER_CHOICES } from '@playpeak/shared';
import { Button } from '@/components/ui/button';
import { FIELD_FOCUS } from '@/components/ui/input';
import type { CategoryData } from './catalogue-types';
import { FilterPill } from './filter-pill';
import { listHref } from './list-address';
import {
  hasAnyFilter,
  playersChange,
  playersChoice,
  withChange,
  type ListFilters,
} from './list-filters';

interface FilterPanelProps {
  basePath: string;
  filters: ListFilters;
  categories: CategoryData[];
  /** On a category page the category is the page, so it is not offered as a filter. */
  onCategoryPage: boolean;
  /** Keeps ids apart when the panel is drawn twice (beside the results and in the phone sheet). */
  idPrefix: string;
}

const legend = 'mb-2 font-semibold';

function PriceForm({
  basePath,
  filters,
  idPrefix,
}: Pick<FilterPanelProps, 'basePath' | 'filters' | 'idPrefix'>) {
  const hidden = Object.entries({
    q: filters.q,
    age: filters.age,
    playersMin: filters.playersMin,
    playersMax: filters.playersMax,
    category: filters.category,
  }).filter(([, value]) => value !== undefined);
  const field = 'min-h-11 w-full rounded-field border-[1.5px] border-input bg-card px-3 text-ink';
  const fieldClass = `${field} ${FIELD_FOCUS}`;
  return (
    <form action={basePath} method="get" className="flex flex-col gap-2">
      {hidden.map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={String(value)} />
      ))}
      <fieldset className="min-w-0">
        <legend className={legend}>Price in rupees</legend>
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor={`${idPrefix}-min`} className="text-[0.875rem] text-ink-soft">
              Lowest
            </label>
            <input
              id={`${idPrefix}-min`}
              name="priceMin"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000}
              defaultValue={filters.priceMin}
              className={fieldClass}
            />
          </div>
          <div className="min-w-0 flex-1">
            <label htmlFor={`${idPrefix}-max`} className="text-[0.875rem] text-ink-soft">
              Highest
            </label>
            <input
              id={`${idPrefix}-max`}
              name="priceMax"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000}
              defaultValue={filters.priceMax}
              className={fieldClass}
            />
          </div>
        </div>
      </fieldset>
      <Button type="submit" size="small" variant="secondary" className="self-start">
        Apply price
      </Button>
    </form>
  );
}

/** Age, players, category and price (CAT-3). Every choice is a link or a plain form, so the page works without scripts. */
export function FilterPanel({
  basePath,
  filters,
  categories,
  onCategoryPage,
  idPrefix,
}: FilterPanelProps) {
  const go = (change: Partial<ListFilters>) => listHref(basePath, withChange(filters, change));
  const chosenPlayers = playersChoice(filters);
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="min-w-0">
        <legend className={legend}>Age</legend>
        <div className="flex flex-wrap gap-2">
          {AGE_STAGES.map((stage) => (
            <FilterPill
              key={stage.key}
              href={go({ age: filters.age === stage.minAge ? undefined : stage.minAge })}
              active={filters.age === stage.minAge}
            >
              {stage.name} {stage.minAge}+
            </FilterPill>
          ))}
        </div>
      </fieldset>
      <fieldset className="min-w-0">
        <legend className={legend}>Players</legend>
        <div className="flex flex-wrap gap-2">
          {PLAYER_CHOICES.map((choice) => {
            const active = chosenPlayers?.key === choice.key;
            return (
              <FilterPill
                key={choice.key}
                href={go(playersChange(active ? undefined : choice))}
                active={active}
              >
                {choice.label}
              </FilterPill>
            );
          })}
        </div>
      </fieldset>
      {onCategoryPage || categories.length === 0 ? null : (
        <fieldset className="min-w-0">
          <legend className={legend}>Category</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => {
              const active = filters.category === category.slug;
              return (
                <FilterPill
                  key={category.id}
                  href={go({ category: active ? undefined : category.slug })}
                  active={active}
                >
                  {category.name}
                </FilterPill>
              );
            })}
          </div>
        </fieldset>
      )}
      <PriceForm basePath={basePath} filters={filters} idPrefix={idPrefix} />
      {hasAnyFilter(filters) ? (
        <Link
          href={basePath}
          scroll={false}
          className="inline-flex min-h-11 items-center font-semibold"
        >
          Clear all
        </Link>
      ) : null}
    </div>
  );
}
