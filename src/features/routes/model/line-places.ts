import {
  haversine,
  M_PER_DEG,
  nearestOnSegment,
  pointToSegmentM,
  type LngLat,
} from '@/shared/utils/geo';

/** A fix this much farther from a stretch than from the nearest one can still be on it. */
const ALSO_NEAR_M = 25;
/** A move between fixes this long tells the way the commuter goes; a longer gap may turn corners. */
export const WAY_MIN_M = 20;
export const WAY_MAX_M = 300;

/** `value` counted round a loop `whole` metres long, from 0 up to `whole`. */
export const mod = (value: number, whole: number): number => ((value % whole) + whole) % whole;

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
 * Every place on `line` that `p` could be on: one for each run of stretches within ALSO_NEAR_M of the
 * nearest, such as the way out and the way back on a road a jeep runs both ways, each at its own
 * nearest point. Stretches next to each other are one run, so a line drawn with many points gives
 * one place, not every point behind. Nearest first.
 */
export function placesNear(line: readonly LngLat[], p: LngLat): LinePlace[] {
  const stretches: (LinePlace & { offM: number })[] = [];
  let walked = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const offM = pointToSegmentM(p, a, b);
    const alongM = walked + haversine(a, nearestOnSegment(p, a, b).point);
    stretches.push({ alongM, way: metresEastNorth(a, b), offM });
    walked += haversine(a, b);
  }
  if (stretches.length === 0) return [];
  const limitM = Math.min(...stretches.map((stretch) => stretch.offM)) + ALSO_NEAR_M;
  const places: (LinePlace & { offM: number })[] = [];
  let isInRun = false;
  for (const stretch of stretches) {
    if (stretch.offM > limitM) {
      isInRun = false;
      continue;
    }
    const last = places.at(-1);
    if (isInRun && last) {
      if (stretch.offM < last.offM) places[places.length - 1] = stretch;
    } else places.push(stretch);
    isInRun = true;
  }
  // A closed line's seam is one place: its last run and its first meet there.
  const [first, last] = [line[0], line.at(-1)];
  const isClosed = !!last && first[0] === last[0] && first[1] === last[1];
  const isSeamRun = stretches[0].offM <= limitM && stretches[stretches.length - 1].offM <= limitM;
  if (isClosed && isSeamRun && places.length > 1) {
    const end = places.pop();
    if (end && end.offM < places[0].offM) places[0] = end;
  }
  return places.sort((x, y) => x.offM - y.offM).map(({ alongM, way }) => ({ alongM, way }));
}
