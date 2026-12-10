import {
  haversine,
  M_PER_DEG,
  nearestOnSegment,
  pointToSegmentM,
  type LngLat,
} from '@/shared/utils/geo';

/** A fix this much farther from a stretch than from the nearest one can still be on it. */
const ALSO_NEAR_M = 25;

/** A place on a line near a point: how far along, and the way the line runs there (east, north). */
export interface LinePlace {
  alongM: number;
  way: [number, number];
}

/** East and north metres from `a` to `b`, on the same flat patch. */
export function metresEastNorth(a: LngLat, b: LngLat): [number, number] {
  const k = Math.cos((a[1] * Math.PI) / 180);
  return [(b[0] - a[0]) * k * M_PER_DEG, (b[1] - a[1]) * M_PER_DEG];
}

/**
 * Every place on `line` that `p` could be on: the nearest stretch's, and any other stretch's within
 * ALSO_NEAR_M of that, such as the way back on a road a jeep runs both ways. Nearest first.
 */
export function placesNear(line: readonly LngLat[], p: LngLat): LinePlace[] {
  const found: (LinePlace & { offM: number })[] = [];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const offM = pointToSegmentM(p, a, b);
    const alongM = walked + haversine(a, nearestOnSegment(p, a, b).point);
    found.push({ alongM, way: metresEastNorth(a, b), offM });
    walked += haversine(a, b);
  }
  if (found.length === 0) return [];
  const nearestM = Math.min(...found.map((place) => place.offM));
  return found
    .filter((place) => place.offM <= nearestM + ALSO_NEAR_M)
    .sort((x, y) => x.offM - y.offM)
    .map(({ alongM, way }) => ({ alongM, way }));
}
