import {
  bboxesOverlap,
  bboxOf,
  haversine,
  lineBounds,
  pointToSegmentM,
  type LngLat,
} from '@/shared/utils/geo';

import type { Hotspot } from './hotspots';
import type { Direction } from './routes';
import { stopsAnywhere } from './stops-anywhere';

/*
 * The routes a commuter can flag down near a point (stopsAnywhere): those whose line passes near,
 * whether or not one of their places to board does. Read off each direction's overview line, the
 * one the published index already holds, so no line file is fetched.
 */

/** A direction whose line passes near the point, and how near. */
export interface LineNear<V extends Direction> {
  direction: V;
  distanceM: number;
}

/**
 * The directions `keep` keeps that stop anywhere and whose line passes within `radiusM` of `at`,
 * with how far off it passes. Each line's box is asked first (lineBounds), so a big map measures
 * only the few lines round the point.
 */
export function linesNear<V extends Direction>(
  at: LngLat,
  directions: readonly V[],
  radiusM: number,
  keep: (v: V) => boolean,
): LineNear<V>[] {
  const reach = bboxOf([at], radiusM);
  const near: LineNear<V>[] = [];
  for (const direction of directions) {
    const line = direction.shape?.coordinates;
    if (!line || line.length < 2 || !stopsAnywhere(direction) || !keep(direction)) continue;
    if (!bboxesOverlap(lineBounds(line), reach)) continue;
    let distanceM = Infinity;
    for (let k = 1; k < line.length; k++)
      distanceM = Math.min(distanceM, pointToSegmentM(at, line[k - 1], line[k]));
    if (distanceM <= radiusM) near.push({ direction, distanceM });
  }
  return near;
}

/** Of the places that board a direction, the one nearest `at`; null with none. */
export function nearestPlace(
  at: LngLat,
  ids: readonly string[],
  byId: ReadonlyMap<string, Hotspot>,
): Hotspot | null {
  let best: { hotspot: Hotspot; distanceM: number } | null = null;
  for (const id of ids) {
    const hotspot = byId.get(id);
    if (!hotspot) continue;
    const distanceM = haversine(at, hotspot.point.coordinates);
    if (!best || distanceM < best.distanceM) best = { hotspot, distanceM };
  }
  return best?.hotspot ?? null;
}
