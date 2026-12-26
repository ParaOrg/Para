import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import type { LibraryFilter } from './signboard-places';
import { SEGMENTS, segmentClasses } from '../common/segment-look';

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
    <div role="radiogroup" aria-label="Which signboards" className={cn(SEGMENTS, 'w-full')}>
      {FILTERS.map(({ filter, label }) => {
        const isCurrent = filter === value;
        return (
          <label key={filter} className={cn('flex-1', segmentClasses(isCurrent))}>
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
