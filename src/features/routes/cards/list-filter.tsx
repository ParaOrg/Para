import type { TooltipPosition } from '@/design-system/primitives/icon-button';

import { FloatingFilter } from './floating-filter';
import { listedRouteCount } from './list-way';
import type { Listing } from '../model/departures';
import type { ModePicks } from '../model/mode-filter';
import type { Direction } from '../model/routes';

/** The route list a filter on the map narrows, as useSavedRoutes keeps it. */
export interface FilteredList {
  candidates: readonly Direction[];
  back: boolean;
  listing: Listing;
  modePicks: ModePicks;
}

interface ListFilterProps {
  list: FilteredList;
  onFilter: (picks: ModePicks) => void;
  /** Where its tooltip points from, as the place it stands needs. */
  tooltip: TooltipPosition;
}

/**
 * A route list's filter floating on the map (FloatingFilter), on the public map and the studio's on
 * a computer, counting the routes the list shows under the picks.
 */
export function ListFilter({ list, onFilter, tooltip }: ListFilterProps) {
  return (
    <FloatingFilter
      modeFilter={{
        picks: list.modePicks,
        onPicks: onFilter,
        routeCount: listedRouteCount(list.candidates, list.back, list.listing, list.modePicks),
      }}
      tooltip={tooltip}
      testId="chooser-filter"
    />
  );
}
