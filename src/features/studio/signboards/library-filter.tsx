import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import type { LibraryFilter } from './signboard-places';

interface LibraryFilterTabsProps {
  value: LibraryFilter;
  /** How many signboards each lists. */
  counts: Record<LibraryFilter, number>;
  onChange: (filter: LibraryFilter) => void;
}

const FILTERS: readonly { filter: LibraryFilter; label: string }[] = [
  { filter: 'all', label: 'All' },
  { filter: 'no-hotspot', label: 'No hotspot yet' },
];

/**
 * All signboards, or those with no hotspot yet, each with its count (Figma 5485:10315). A radio
 * group: Tab reaches it once and the arrow keys move between the two.
 */
export function LibraryFilterTabs({ value, counts, onChange }: LibraryFilterTabsProps) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Which signboards"
      className="flex h-9 w-full rounded-full border border-stroke-default p-0.5"
    >
      {FILTERS.map(({ filter, label }) => {
        const isCurrent = filter === value;
        return (
          <label
            key={filter}
            className={cn(
              'flex flex-1 cursor-pointer items-center justify-center rounded-full text-sm/5',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-stroke-dark',
              isCurrent
                ? 'bg-parabrand-3 font-semibold text-parabrand-11'
                : 'font-medium text-text-primary hover:bg-bg-surface-secondary',
            )}
          >
            <input
              type="radio"
              name={name}
              value={filter}
              checked={isCurrent}
              onChange={() => onChange(filter)}
              className="sr-only"
            />
            {label} {counts[filter]}
          </label>
        );
      })}
    </div>
  );
}
