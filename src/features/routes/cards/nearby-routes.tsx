import { useId } from 'react';

import { RouteCardStack } from './route-card-stack';
import { compassWay } from '../model/compass-way';
import type { Livery } from '../model/liveries';
import type { Direction } from '../model/routes';
import type { NearbyPlace } from '../model/routes-nearby';

/** A place's routes go by the compass alone, as a hintuan's card's do: each lists the way it boards. */
const PLACE_WAY = compassWay(null);

interface NearbyRoutesProps {
  /** Where to board, nearest first, and the routes offered there (routesNearby). */
  places: readonly NearbyPlace<Direction>[];
  /** A route picked: its trip, wearing the card's colour. */
  onRoute: (v: Direction, livery: Livery) => void;
}

/**
 * The routes a commuter can catch near them, or around the map's centre circle, as plain
 * RouteCards edge to edge, nearest place to board first; a tap opens the trip, as anywhere else.
 * Nothing else is drawn: the cards are the recommendation. The heading is a screen reader's alone,
 * as the route list's is.
 */
export function NearbyRoutes({ places, onRoute }: NearbyRoutesProps) {
  const headingId = useId();
  return (
    <section data-testid="nearby-routes" aria-labelledby={headingId} className="flex flex-col">
      <h2 id={headingId} className="sr-only">
        Routes nearby
      </h2>
      {places.map(({ hotspot, directions }) => (
        <RouteCardStack
          key={hotspot.id}
          routes={directions}
          back={false}
          listing="every-line"
          way={PLACE_WAY}
          onRoute={onRoute}
          testId="near"
        />
      ))}
    </section>
  );
}
