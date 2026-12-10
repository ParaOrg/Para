import type { TooltipPosition } from '@/design-system/primitives/icon-button';
import { FilterIcon } from '@/shared/ui/map-control-icons';

import { ModeFilterButton, type ListModeFilter } from './mode-filter-button';

interface FloatingFilterProps {
  modeFilter: ListModeFilter;
  /** Where its tooltip points from, as the place it stands needs. */
  tooltip: TooltipPosition;
  /** What the e2e suites find it by. */
  testId: string;
}

/**
 * The filter floating on the map (4879:37812): a 48 IconButton under shadow-sm, the modes picked
 * counted. One look for a route list's filter (ListFilter) and the map's own (MapFilter).
 */
export function FloatingFilter({ modeFilter, tooltip, testId }: FloatingFilterProps) {
  return (
    <span className="flex rounded-full shadow-sm">
      <ModeFilterButton
        modeFilter={modeFilter}
        icon={<FilterIcon />}
        tooltip={tooltip}
        testId={testId}
      />
    </span>
  );
}
