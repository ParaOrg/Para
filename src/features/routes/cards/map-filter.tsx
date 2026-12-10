import type { TooltipPosition } from '@/design-system/primitives/icon-button';

import { FloatingFilter } from './floating-filter';
import { passesModePicks, type ModePicks } from '../model/mode-filter';
import { isDrawn, type Direction } from '../model/routes';

interface MapFilterProps {
  /** Every direction on the map. */
  directions: readonly Direction[];
  picks: ModePicks;
  onFilter: (picks: ModePicks) => void;
  /** Where its tooltip points from, as the place it stands needs. */
  tooltip: TooltipPosition;
}

/** How many routes the picks leave drawn on the map: each route once, however many directions. */
function routesLeft(directions: readonly Direction[], picks: ModePicks): number {
  const routeIds = directions
    .filter((direction) => isDrawn(direction) && passesModePicks(direction, picks))
    .map((direction) => direction.routeId);
  return new Set(routeIds).size;
}

/**
 * The map's own filter, from the first look, nothing open: the route list's (FloatingFilter) over
 * locate-me, its menu counting the routes the picks leave on the map. The map draws only those,
 * and the lists keep the picks (useSavedRoutes).
 */
export function MapFilter({ directions, picks, onFilter, tooltip }: MapFilterProps) {
  return (
    <FloatingFilter
      modeFilter={{ picks, onPicks: onFilter, routeCount: routesLeft(directions, picks) }}
      tooltip={tooltip}
      testId="map-filter"
    />
  );
}
