import { useId } from 'react';

import { RouteCardStack } from './route-card-stack';
import type { WayRule } from '../model/departures';
import type { Hotspot } from '../model/hotspots';
import type { Livery } from '../model/liveries';
import type { Direction } from '../model/routes';
import type { NearbyPlace } from '../model/routes-nearby';

interface NearbyRoutesProps {
  /** Where to board, nearest first, and the routes offered there (routesNearby). */
  places: readonly NearbyPlace<Direction>[];
  /** The page's way round (compassWay), as its lists and idle map go. */
  way: WayRule;
  /** A route picked: its trip, wearing the card's colour, from the place it is boarded. */
  onRoute: (v: Direction, livery: Livery, board: Hotspot) => void;
}

/**
 * The routes a commuter can catch near them, or near the middle of the map in sight, as plain
 * RouteCards edge to edge, nearest place to board first; a tap opens the trip from that place.
 * Nothing else is drawn: the cards are the recommendation. The heading is a screen reader's alone,
 * as the route list's is.
 */
export function NearbyRoutes({ places, way, onRoute }: NearbyRoutesProps) {
  const headingId = useId();
  return (
    <section data-testid="nearby-routes" aria-labelledby={headingId} className="flex flex-col">
      <h2 id={headingId} className="sr-only">
        Routes near
      </h2>
      {places.map(({ hotspot, directions }) => (
        <RouteCardStack
          key={hotspot.id}
          routes={directions}
          back={false}
          listing="every-line"
          way={way}
          onRoute={(v, livery) => onRoute(v, livery, hotspot)}
          testId="near"
        />
      ))}
    </section>
  );
}
