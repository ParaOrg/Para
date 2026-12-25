import type { MapLibreMap } from 'maplibre-gl';

import type { LngLat } from '@/shared/utils/geo';

import { streetTilesAround, walkWaysAround, waysRound } from './walk-ways-around';
import { streetWalk, type StreetWalk } from '../geo/street-walk';

/*
 * Fetched only once a route opens from Routes near (useStreetWalk) or a walk of Go here's is looked
 * at closely (watchForStreets): the street walk's search is not in the code the page opens with.
 */

/**
 * The walk from `start` to `board` along the streets `map` has loaded round them (streetWalk), or
 * the straight line, saying why, where they give none.
 */
export function streetWalkAround(map: MapLibreMap, start: LngLat, board: LngLat): StreetWalk {
  return streetWalk(start, board, walkWaysAround(map, start, board));
}

/** What the streets loaded so far say of a walk. */
export interface StreetAnswer {
  walk: StreetWalk;
  /** The tiles it was looked for in (StreetTiles). */
  tilesName: string;
  /** All the tiles round it were in, so no other answer is to come. */
  isWhole: boolean;
}

/**
 * streetWalkAround, with the tiles it was read from; or null, with no search made, where those are
 * tiles it was looked for in before (`seen`, their names).
 */
export function streetAnswerAround(
  map: MapLibreMap,
  start: LngLat,
  board: LngLat,
  seen: ReadonlySet<string>,
): StreetAnswer | null {
  const tiles = streetTilesAround(map, start, board);
  if (seen.has(tiles.name)) return null;
  const walk = streetWalk(start, board, waysRound(tiles, start, board));
  return { walk, tilesName: tiles.name, isWhole: tiles.isWhole };
}
