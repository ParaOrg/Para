import type { Ring } from '@/features/routes/geo/ring';
import type { DirectionRow } from '@/features/routes/model/routes';

import { linesOf } from './live';
import { nearOutline } from './near-outline';

/**
 * Every direction, those any of these outlines can reach read in full: the
 * list holds overviews (0009), and a link's sequence is an index into the
 * full line, so they are read before anything is worked out on them.
 */
export async function withLinesNear(
  rings: readonly Ring[],
  directions: readonly DirectionRow[],
): Promise<DirectionRow[]> {
  const reached = new Set(rings.flatMap((ring) => nearOutline(ring, directions)));
  const near = directions.filter((v) => reached.has(v));
  const byId = new Map((await linesOf(near)).map((v) => [v.id, v]));
  return directions.map((v) => byId.get(v.id) ?? v);
}
