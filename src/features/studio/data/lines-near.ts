import { PASS_WITHIN_M } from '@/features/routes/geo/pass';
import type { Ring } from '@/features/routes/geo/ring';
import { directionLine, type DirectionRow } from '@/features/routes/model/routes';
import { bboxesOverlap, bboxOf } from '@/shared/utils/geo';
import { OVERVIEW_M } from '@/shared/utils/line-precision';

import { linesOf } from './live';

/** How far from an outline a line may be and still matter to it: the starts-here distance, the pass rule and the overview's own slack. */
const REACH_M = 100 + PASS_WITHIN_M + OVERVIEW_M;

/**
 * Every direction, those any of these outlines can reach read in full: the
 * list holds overviews (0009), and a link's sequence is an index into the
 * full line, so they are read before anything is worked out on them.
 */
export async function withLinesNear(
  rings: readonly Ring[],
  directions: readonly DirectionRow[],
): Promise<DirectionRow[]> {
  const reaches = rings.map((ring) => bboxOf(ring, REACH_M));
  const near = directions.filter((v) => {
    const line = directionLine(v);
    if (line.length < 2) return false;
    const box = bboxOf(line);
    return reaches.some((reach) => bboxesOverlap(box, reach));
  });
  const byId = new Map((await linesOf(near)).map((v) => [v.id, v]));
  return directions.map((v) => byId.get(v.id) ?? v);
}
