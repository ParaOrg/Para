import type { TooltipPosition } from '@/design-system/primitives/icon-button';

import { ListFilter } from './list-filter';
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
 * The map's own filter, from the first look, nothing open: the route list's (ListFilter, one look
 * for both) over locate-me, as a list of every direction on the map, its menu counting the routes the picks leave on the map. The map draws only those,
 * and the lists keep the picks (useSavedRoutes).
 */
export function MapFilter({ directions, picks, onFilter, tooltip }: MapFilterProps) {
  return (
    <ListFilter
      list={{ candidates: directions, back: false, listing: 'every-line', modePicks: picks }}
      onFilter={onFilter}
      tooltip={tooltip}
      routeCount={routesLeft(directions, picks)}
      testId="map-filter"
    />
  );
}
