import { ListFilter } from '@/features/routes/cards/list-filter';
import { MapFilter } from '@/features/routes/cards/map-filter';
import type { useRouteCards } from '@/features/routes/map/use-route-cards';
import type { useSavedRoutes } from '@/features/routes/map/use-saved-routes';

interface FilterOverLocateProps {
  /** Every direction on the map, and the kinds of ride picked. */
  saved: Pick<ReturnType<typeof useSavedRoutes>, 'directions' | 'modePicks'>;
  /** The cards over the map: the route list up, if one is, and whether it floats (a wide screen). */
  routeCards: Pick<ReturnType<typeof useRouteCards>, 'listUp' | 'floats' | 'cards' | 'camera'>;
}

/**
 * The funnel over locate-me: a route list's filter while one is up and not floating (floating, it
 * is in the list's own row); with nothing open, the map's own (MapFilter), once its routes are in.
 * Nothing over a trip or a hotspot's card. The picks are one, kept by useSavedRoutes, so either
 * narrows both.
 */
export function FilterOverLocate({ saved, routeCards }: FilterOverLocateProps) {
  const { listUp, floats, cards, camera } = routeCards;
  if (listUp) {
    if (floats) return null;
    return <ListFilter list={listUp} onFilter={camera.filterList} tooltip="right" />;
  }
  // Nothing to narrow till the map's routes are in: no menu offering none.
  if (cards.open || saved.directions.length === 0) return null;
  // `data-map-filter`: where it shows, the map-style pill stands over it (MapViewCorner).
  return (
    <span data-map-filter className="contents">
      <MapFilter
        directions={saved.directions}
        picks={saved.modePicks}
        onFilter={camera.filterList}
        tooltip="right"
      />
    </span>
  );
}
