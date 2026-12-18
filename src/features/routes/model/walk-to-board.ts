import type { LngLat } from '@/shared/utils/geo';

import { streetWalk, type StreetWalk } from '../geo/street-walk';
import type { WalkWay } from '../geo/walk-ways';

/*
 * The walk to a route opened from Routes near: from where the list was measured, the commuter or
 * the middle in sight, to where the route is boarded. Worked out on the phone (ADR 0004), from the
 * streets the map's own tiles already hold.
 */

/**
 * The walk from `start` to `board`, where the route is boarded: along `ways`, the map's streets
 * round them (walkWaysAround), or the straight line, saying why, when they give none or none are
 * given (streetWalk). Its `metres` are the walk's own, for its time (walkMinutes).
 */
export function walkLine(start: LngLat, board: LngLat, ways: readonly WalkWay[] = []): StreetWalk {
  return streetWalk(start, board, ways);
}
