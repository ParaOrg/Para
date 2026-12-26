import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import type { LibraryFilter } from './signboard-places';
import { TAB, TAB_WORDS } from '../panels/tab-look';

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
 * All signboards, or those with no hotspot yet, each with its count (Figma 69:765): tabs to look
 * at, a radio group to use. Tab reaches it once and the arrow keys move between the two.
 */
export function LibraryFilterTabs({ value, counts, onChange }: LibraryFilterTabsProps) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label="Which signboards" className="flex gap-1">
      {FILTERS.map(({ filter, label }) => (
        <label
          key={filter}
          className={cn(
            TAB_WORDS,
            TAB[filter === value ? 'selected' : 'rest'],
            'flex cursor-pointer items-center gap-1.5 rounded-t-sm has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-para-border-focus',
          )}
        >
          <input
            type="radio"
            name={name}
            value={filter}
            checked={filter === value}
            onChange={() => onChange(filter)}
            className="sr-only"
          />
          {label}{' '}
          <span className="text-sm/5 font-medium text-para-text-secondary">{counts[filter]}</span>
        </label>
      ))}
    </div>
  );
}
