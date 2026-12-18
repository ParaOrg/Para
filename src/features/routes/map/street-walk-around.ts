import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { walkWaysAround } from './walk-ways-around';
import type { StreetWalk } from '../geo/street-walk';
import { walkLine } from '../model/walk-to-board';

/*
 * Fetched only once a route opens from Routes near (useStreetWalk): the street walk's search is
 * not in the code the page opens with.
 */

/** The walk from `start` to `board` along the streets `map` has loaded round them (walkLine). */
export function streetWalkAround(map: MapLibreMap, start: LngLat, board: LngLat): StreetWalk {
  return walkLine(start, board, walkWaysAround(map, start, board));
}
