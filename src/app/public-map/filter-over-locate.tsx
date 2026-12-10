import { ListFilter, type FilteredList } from '@/features/routes/cards/list-filter';
import { MapFilter } from '@/features/routes/cards/map-filter';
import type { ModePicks } from '@/features/routes/model/mode-filter';
import type { Direction } from '@/features/routes/model/routes';

interface FilterOverLocateProps {
  /** Every direction on the map, and the kinds of ride picked (useSavedRoutes). */
  saved: { directions: readonly Direction[]; modePicks: ModePicks };
  /** The cards over the map (useRouteCards): the route list up, if one is, and where it stands. */
  routeCards: {
    listUp: FilteredList | null;
    /** True where the list floats (a wide screen): its filter is in the list's own row then. */
    floats: boolean;
    cards: { open: boolean };
    camera: { filterList: (picks: ModePicks) => void };
  };
}

/**
 * The funnel over locate-me: a route list's filter while one is up
 * and not floating; with nothing open, the map's own (MapFilter), once its routes are in. Nothing over
 * a trip or a hotspot's card. The picks are one, kept by useSavedRoutes, so either narrows both.
 */
export function FilterOverLocate({ saved, routeCards }: FilterOverLocateProps) {
  const { listUp, floats, cards, camera } = routeCards;
  if (listUp) {
    if (floats) return null;
    return <ListFilter list={listUp} onFilter={camera.filterList} tooltip="right" />;
  }
  // Nothing to narrow till the map's routes are in: no menu offering none.
  if (cards.open || saved.directions.length === 0) return null;
  return (
    <MapFilter
      directions={saved.directions}
      picks={saved.modePicks}
      onFilter={camera.filterList}
      tooltip="right"
    />
  );
}
