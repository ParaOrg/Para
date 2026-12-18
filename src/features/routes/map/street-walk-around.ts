import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { walkWaysAround } from './walk-ways-around';
import { streetWalk, type StreetWalk } from '../geo/street-walk';

/*
 * Fetched only once a route opens from Routes near (useStreetWalk): the street walk's search is
 * not in the code the page opens with.
 */

/**
 * The walk from `start` to `board` along the streets `map` has loaded round them (streetWalk), or
 * the straight line, saying why, where they give none.
 */
export function streetWalkAround(map: MapLibreMap, start: LngLat, board: LngLat): StreetWalk {
  return streetWalk(start, board, walkWaysAround(map, start, board));
}
