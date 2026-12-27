import { useId } from 'react';

import { NearRouteCard } from './near-route-card';
import type { Hotspot } from '../model/hotspots';
import type { Livery } from '../model/liveries';
import type { Direction } from '../model/routes';
import type { NearRoute } from '../model/routes-nearby';

interface NearbyRoutesProps {
  /** The routes near, nearest first, each with the ways it can be caught (routesNearby). */
  routes: readonly NearRoute<Direction>[];
  /** Found round the middle of the map in sight, not the commuter: their distances say so. */
  isFromMiddle: boolean;
  /** A way picked: its trip, wearing the card's colour, from the place it is boarded. */
  onRoute: (v: Direction, livery: Livery, board: Hotspot) => void;
}

/**
 * The routes a commuter can catch near them, or near the middle of the map in sight, a card a
 * route (NearRouteCard) edge to edge, nearest first; a tap on a way opens its trip from where it is
 * boarded. The heading is a screen reader's alone, as the route list's is.
 */
export function NearbyRoutes({ routes, isFromMiddle, onRoute }: NearbyRoutesProps) {
  const headingId = useId();
  return (
    <section data-testid="nearby-routes" aria-labelledby={headingId} className="flex flex-col">
      <h2 id={headingId} className="sr-only">
        Routes near
      </h2>
      {routes.map((route) => (
        <NearRouteCard
          key={route.routeId}
          route={route}
          isFromMiddle={isFromMiddle}
          onWay={({ direction, board }, livery) => onRoute(direction, livery, board)}
        />
      ))}
    </section>
  );
}
