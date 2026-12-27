import { useId, type ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

import type { CityChoice, CityGroup } from './signboard-cities';

interface CollectionCitiesProps {
  /** Every city with a board, and No city yet, in the order they are listed. */
  groups: readonly CityGroup<unknown>[];
  /** How many boards there are in all. */
  total: number;
  value: CityChoice;
  onChange: (city: CityChoice) => void;
}

/**
 * The cities the collection is put in order by, each with how many boards it has: a rail at the
 * window's left (Figma 184:21), and on a phone a row of chips that slides (186:1468).
 */
export function CollectionCities({ groups, total, value, onChange }: CollectionCitiesProps) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label="City"
      className="flex shrink-0 [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-3 sm:w-58 sm:flex-col sm:gap-1 sm:overflow-x-hidden sm:overflow-y-auto sm:border-r sm:border-para-border-subtle sm:px-3 sm:py-4"
    >
      <CityOption
        name={name}
        count={total}
        isChosen={value === 'all'}
        onChoose={() => onChange('all')}
      >
        All<span className="max-sm:sr-only"> cities</span>
      </CityOption>
      {groups.map((group) => (
        <CityOption
          key={group.key}
          name={name}
          count={group.boards.length}
          isChosen={value === group.key}
          isApart={group.key === 'no-city'}
          onChoose={() => onChange(group.key)}
        >
          {group.name}
        </CityOption>
      ))}
    </div>
  );
}

interface CityOptionProps {
  /** The group's, shared by its options. */
  name: string;
  count: number;
  isChosen: boolean;
  /** Under a line of its own in the rail: it is no city. */
  isApart?: boolean;
  onChoose: () => void;
  children: ReactNode;
}

function CityOption({
  name,
  count,
  isChosen,
  isApart = false,
  onChoose,
  children,
}: CityOptionProps) {
  return (
    <>
      {isApart && (
        <span aria-hidden className="my-1 h-px shrink-0 bg-para-border-subtle max-sm:hidden" />
      )}
      <label
        className={cn(
          'relative flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm/5 font-medium whitespace-nowrap has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-para-border-focus sm:h-auto sm:min-h-10 sm:gap-2 sm:rounded-xl sm:border-transparent sm:py-2 sm:whitespace-normal forced-colors:has-checked:outline-2',
          isChosen
            ? 'border-para-border-selected bg-para-surface-selected text-para-text-action sm:font-semibold'
            : 'border-para-border-default bg-para-surface-default text-para-text-primary hover:bg-para-surface-hover',
        )}
      >
        <input
          type="radio"
          name={name}
          checked={isChosen}
          onChange={onChoose}
          className="sr-only"
        />
        <span className="min-w-0 sm:flex-1">{children}</span>{' '}
        <span className={cn('font-normal', !isChosen && 'text-para-text-secondary')}>{count}</span>
      </label>
    </>
  );
}
