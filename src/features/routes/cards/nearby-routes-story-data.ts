import type { Hotspot } from '../model/hotspots';
import type { Direction } from '../model/routes';
import type { NearRoute } from '../model/routes-nearby';

/*
 * The routes near that the stories share, shaped like the published map: a bus boarded at Ever
 * Gotesco, the nearer, and a jeep at Lagro Hintuan 1, along Commonwealth. Sample data, not the map.
 */

/** A drawn direction of a route from `from` to `to`, by `mode`. */
export function direction(
  id: string,
  from: string,
  to: string,
  mode: Direction['route']['mode'],
): Direction {
  return {
    id,
    routeId: `r-${id}`,
    name: `${from} → ${to}`,
    originTerminal: null,
    destinationTerminal: null,
    shape: {
      type: 'LineString',
      coordinates: [
        [121.08, 14.69],
        [121.08, 14.72],
      ],
    },
    reversed: false,
    confidence: 'drawn',
    route: {
      id: `r-${id}`,
      signboard: null,
      longName: null,
      mode,
      fareNote: null,
      headHotspotId: `${id}-head`,
      tailHotspotId: `${id}-tail`,
      via: null,
      name: `${from} – ${to}`,
    },
  };
}

/** A hintuan by its ground name, at a sample point. */
export function hintuan(id: string, name: string): Hotspot {
  return {
    id,
    name,
    informal: null,
    aliases: [],
    kind: 'hintuan',
    point: { type: 'Point', coordinates: [121.08, 14.7] },
    area: null,
    note: null,
    createdAt: '2026-12-01T00:00:00Z',
  };
}

/** A route near caught one way only: `metres` off at `hotspot`, a ride of 9.4 km. */
const oneWay = (hotspot: Hotspot, metres: number, way: Direction): NearRoute<Direction> => ({
  routeId: way.routeId,
  ways: [{ direction: way, board: hotspot, place: hotspot, distanceM: metres, rideM: 9400 }],
});

const LAGRO = oneWay(
  hintuan('lagro-1', 'Lagro Hintuan 1'),
  210,
  direction('tala-sm', 'Tala', 'SM Fairview', 'jeepney'),
);
export const EVER = oneWay(
  hintuan('ever', 'Ever Gotesco Commonwealth'),
  80,
  direction('fv-quiapo', 'SM Fairview', 'Quiapo', 'bus'),
);

/** Two routes near, nearest first, as routesNearby hands them over. */
export const NEARBY_STORY_ROUTES = [EVER, LAGRO] as const;
