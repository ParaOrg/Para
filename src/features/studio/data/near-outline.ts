import { PASS_WITHIN_M } from '@/features/routes/geo/pass';
import type { Ring } from '@/features/routes/geo/ring';
import { directionLine, type DirectionRow } from '@/features/routes/model/routes';
import { bboxesOverlap, bboxOf, lineBounds } from '@/shared/utils/geo';
import { OVERVIEW_M } from '@/shared/utils/line-precision';

/** How far from an outline a line may be and still matter to it: the starts-here distance, the pass rule and the overview's own slack. */
const REACH_M = 100 + PASS_WITHIN_M + OVERVIEW_M;

/**
 * The directions an outline can reach, by their bounds alone: every one it can
 * be linked to is among them, so asking them alone gives the same links as
 * asking them all.
 */
export function nearOutline(ring: Ring, directions: readonly DirectionRow[]): DirectionRow[] {
  const reach = bboxOf(ring, REACH_M);
  return directions.filter((v) => {
    const line = directionLine(v);
    return line.length >= 2 && bboxesOverlap(lineBounds(line), reach);
  });
}
