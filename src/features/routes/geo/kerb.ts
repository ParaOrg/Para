import { M_PER_DEG, haversine, type LngLat } from '@/shared/utils/geo';

/*
 * The kerb a direction is boarded from: its babaan side, on the right of travel (traffic keeps
 * right), papunta and balikan alike. A route's line is drawn down the road's middle, so the kerb
 * is a step out from it, to the right of the way the line runs.
 */

/** How far out from a route's line its kerb is: about a lane and a half. A guess until measured. */
export const KERB_M = 6;
/** How far along the line its heading is read: a vertex repeated, or a step of a metre, says none. */
const HEADING_M = 1;

/**
 * Where a direction is boarded at `at`, the point of its line where it is split: KERB_M out on the
 * right of travel, the heading read off `ahead` (from `at` on), else off the end of `behind` for
 * a split at the line's very end. `at` itself where the line gives no heading.
 */
export function kerbOf(
  at: LngLat,
  ahead: readonly LngLat[],
  behind: readonly LngLat[],
  metres: number = KERB_M,
): LngLat {
  const next = ahead.find((p) => haversine(at, p) >= HEADING_M);
  const before = behind.findLast((p) => haversine(at, p) >= HEADING_M);
  const [from, to] = next ? [at, next] : before ? [before, at] : [at, at];
  const cos = Math.cos((at[1] * Math.PI) / 180);
  const east = (to[0] - from[0]) * cos;
  const north = to[1] - from[1];
  const length = Math.hypot(east, north);
  if (length === 0) return at;
  // A quarter turn clockwise of the heading: its right.
  const [rightEast, rightNorth] = [north / length, -east / length];
  const step = metres / M_PER_DEG;
  return [at[0] + (rightEast * step) / cos, at[1] + rightNorth * step];
}
