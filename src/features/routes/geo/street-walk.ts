import { haversine, type LngLat } from '@/shared/utils/geo';

import { walkGraph } from './walk-graph';
import { walkPath } from './walk-path';
import { planeAround, type PlaneBox } from './walk-plane';
import type { WalkWay } from './walk-ways';

/*
 * The walk from a commuter to a place to board, along the streets of the
 * basemap's own tiles, worked out on the phone: no outside service, so it is
 * free, private, and works offline wherever the tiles are cached. When the
 * streets cannot give one, the walk is the straight line, and says why.
 */

/** How far round the two ends the streets are read, in metres: room for a walk round a block. */
const MARGIN_M = 200;
/** A walk along the streets longer than this many straight lines is more likely a gap in the map. */
const MAX_DETOUR = 3;

/** Why a walk is the straight line. */
export type StraightReason = 'no-streets' | 'far-from-streets' | 'no-path' | 'detour';

export interface StreetWalk {
  /** From the start to the place to board. */
  coordinates: LngLat[];
  metres: number;
  /** Null when the walk follows the streets. */
  straightBecause: StraightReason | null;
}

function straight(start: LngLat, boardingPlace: LngLat, because: StraightReason): StreetWalk {
  return {
    coordinates: [start, boardingPlace],
    metres: haversine(start, boardingPlace),
    straightBecause: because,
  };
}

/** The walk from `start` to `boardingPlace` along `ways`, the basemap's `transportation` features round them. */
export function streetWalk(
  start: LngLat,
  boardingPlace: LngLat,
  ways: readonly WalkWay[],
): StreetWalk {
  const plane = planeAround(start);
  const [from, to] = [plane.toPlane(start), plane.toPlane(boardingPlace)];
  const box: PlaneBox = [
    Math.min(from.x, to.x) - MARGIN_M,
    Math.min(from.y, to.y) - MARGIN_M,
    Math.max(from.x, to.x) + MARGIN_M,
    Math.max(from.y, to.y) + MARGIN_M,
  ];
  const graph = walkGraph(ways, plane, box);
  if (graph.edges.length === 0) return straight(start, boardingPlace, 'no-streets');
  const path = walkPath(graph, from, to);
  if (typeof path === 'string') return straight(start, boardingPlace, path);
  const crow = Math.hypot(to.x - from.x, to.y - from.y);
  if (path.metres > MAX_DETOUR * crow + MARGIN_M / 2)
    return straight(start, boardingPlace, 'detour');
  const coordinates = path.points
    .filter((point, k, all) => k === 0 || point.x !== all[k - 1].x || point.y !== all[k - 1].y)
    .map(plane.toLngLat);
  coordinates[0] = start;
  coordinates[coordinates.length - 1] = boardingPlace;
  return { coordinates, metres: path.metres, straightBecause: null };
}
