import { useId } from 'react';

import { cn } from '@/shared/utils/cn';

import { MODE_LABELS } from './osm-route-modes';
import { formatCount } from './osm-table-paging';
import { MODE_TABS, type ModeTab } from './osm-table-query';

interface OsmModeTabsProps {
  value: ModeTab;
  /** Each tab's count under the other filters (modeCounts); null while the index loads. */
  counts: Record<ModeTab, number> | null;
  onChange: (mode: ModeTab) => void;
}

const LABELS: Record<ModeTab, string> = { all: 'All', ...MODE_LABELS };

/**
 * The count tabs, the page's one mode choice (Figma 71:9): All, Jeepney, UV Express, Bus and Rail,
 * each with what it would list. A radio group, so Tab reaches it once and the arrow keys move
 * between the modes. The chosen one is underlined as well as bold. On a phone they run past the
 * screen's edge and scroll sideways.
 */
export function OsmModeTabs({ value, counts, onChange }: OsmModeTabsProps) {
  const name = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Mode"
      className="flex items-center gap-1 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4"
    >
      {MODE_TABS.map((mode) => {
        const isCurrent = mode === value;
        return (
          <label
            key={mode}
            className={cn(
              // Relative: the hidden radio stays on its tab, so a focus scrolls the row, not the page.
              'relative flex h-11 shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-1 text-base/6 sm:h-10',
              'has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-para-border-focus',
              isCurrent
                ? 'border-para-border-selected font-semibold text-para-text-primary'
                : 'border-transparent font-medium text-para-text-secondary hover:border-para-border-strong hover:text-para-text-primary',
            )}
          >
            <input
              type="radio"
              name={name}
              value={mode}
              checked={isCurrent}
              onChange={() => onChange(mode)}
              className="sr-only"
            />
            {LABELS[mode]}
            {counts && (
              <span className="text-sm/5 font-medium text-para-text-secondary">
                {formatCount(counts[mode])}
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}
