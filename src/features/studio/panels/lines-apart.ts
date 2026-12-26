import { pointToSegmentM, type LngLat } from '@/shared/utils/geo';

/** Nearer than this everywhere, two lines are the same one. */
const SAME_LINE_M = 5;
/** Points of a line looked at: enough to find where it leaves the other, on the longest route. */
const LOOKED_AT = 200;

/**
 * The point of `line` farthest from `other`, where its name can stand and mean it alone; null where
 * the two run together all the way.
 */
export function farthestFrom(line: readonly LngLat[], other: readonly LngLat[]): LngLat | null {
  if (other.length < 2) return null;
  const step = Math.max(1, Math.ceil(line.length / LOOKED_AT));
  let farthest: LngLat | null = null;
  let farthestM = SAME_LINE_M;
  // The ends aside: A and B stand there.
  for (let i = 1; i < line.length - 1; i += step) {
    const point = line[i];
    const metres = distanceToLine(point, other);
    if (metres > farthestM) [farthest, farthestM] = [point, metres];
  }
  return farthest;
}

function distanceToLine(point: LngLat, line: readonly LngLat[]): number {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++)
    nearest = Math.min(nearest, pointToSegmentM(point, line[i - 1], line[i]));
  return nearest;
}
