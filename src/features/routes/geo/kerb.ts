import { M_PER_DEG, haversine, lineLength, sliceLine, type LngLat } from '@/shared/utils/geo';

/*
 * The kerb a direction is boarded from: its babaan side, on the right of travel (traffic keeps
 * right), papunta and balikan alike. A route's line is drawn down the road's middle, so the kerb
 * is a step out from it, to the right of the way the line runs.
 */

/** How far out from a route's line its kerb is: about a lane and a half. A guess until measured. */
export const KERB_M = 6;
/**
 * How far each way of the split its heading is read: a stretch of road, so a split at a corner,
 * or a vertex or two either side of it, takes the road's way and not one short step's.
 */
const HEADING_SPAN_M = 10;
/** Less than a metre between the two ends of that stretch says no heading. */
const HEADING_M = 1;

/**
 * Where a direction is boarded at `at`, the point of its line where it is split: KERB_M out on the
 * right of travel, the heading read from HEADING_SPAN_M back along `behind` (which ends at `at`) to
 * HEADING_SPAN_M on along `ahead` (from `at` on), so either may be empty at the line's ends.
 * `at` itself where the line gives no heading.
 */
export function kerbOf(
  at: LngLat,
  ahead: readonly LngLat[],
  behind: readonly LngLat[],
  metres: number = KERB_M,
): LngLat {
  const behindM = lineLength(behind);
  const from = sliceLine(behind, Math.max(0, behindM - HEADING_SPAN_M), behindM)[0] ?? at;
  const to = sliceLine(ahead, 0, Math.min(HEADING_SPAN_M, lineLength(ahead))).at(-1) ?? at;
  if (haversine(from, to) < HEADING_M) return at;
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
