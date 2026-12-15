import type { TooltipPosition } from '@/design-system/primitives/icon-button';
import { FilterIcon } from '@/shared/ui/map-control-icons';
import type { LngLat } from '@/shared/utils/geo';

import { listedRouteCount } from './list-way';
import { ModeFilterButton } from './mode-filter-button';
import type { Listing } from '../model/departures';
import type { ModePicks } from '../model/mode-filter';
import type { Direction } from '../model/routes';

/** The route list a filter on the map narrows, as useSavedRoutes keeps it. */
export interface FilteredList {
  candidates: readonly Direction[];
  back: boolean;
  listing: Listing;
  modePicks: ModePicks;
  near: LngLat | null;
}

interface ListFilterProps {
  list: FilteredList;
  onFilter: (picks: ModePicks) => void;
  /** Where its tooltip points from, as the place it stands needs. */
  tooltip: TooltipPosition;
  /** The routes the picks leave, where the caller counts them (MapFilter); else the list's own. */
  routeCount?: number;
  /** What the e2e suites find it by. */
  testId?: string;
}

/**
 * A route list's filter floating on the map (4879:37812), on the public map and the studio's on a
 * computer: a 48 IconButton under shadow-sm, the modes picked counted.
 */
export function ListFilter({
  list,
  onFilter,
  tooltip,
  routeCount,
  testId = 'chooser-filter',
}: ListFilterProps) {
  return (
    <span className="flex rounded-full shadow-sm">
      <ModeFilterButton
        modeFilter={{
          picks: list.modePicks,
          onPicks: onFilter,
          routeCount:
            routeCount ??
            listedRouteCount(list.candidates, list.back, list.listing, list.modePicks, list.near),
        }}
        icon={<FilterIcon />}
        tooltip={tooltip}
        testId={testId}
      />
    </span>
  );
}
