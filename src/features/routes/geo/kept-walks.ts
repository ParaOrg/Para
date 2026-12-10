import { bboxesOverlap, lineBounds, type LngLat } from '@/shared/utils/geo';

import { passBounds } from './pass';
import type { Ring } from './ring';

type Walk<T> = (line: readonly LngLat[], ring: Ring, withinM: number, stepM: number) => T[];
/** A kept walk's answer, the same array for every caller: read-only. */
type Kept<T> = (
  line: readonly LngLat[],
  ring: Ring,
  withinM: number,
  stepM: number,
) => readonly T[];

/**
 * `walk`, kept per line and box: a route tap asks the same walk of its card's timeline, the lit
 * ride's cut and its end labels (pass-runs.ts). Keyed on the line array, as ride.ts's turned-round
 * copies are (no line is changed in place, so a new line is a new key), and a box by its points,
 * its ring being made afresh each time it is asked for (hotspotRing). A box outside the line's
 * bounds passes nothing and is not kept, so a line keeps only the boxes near it. Read-only: every
 * caller gets the same answer.
 */
export function keptWalks<T>(walk: Walk<T>): Kept<T> {
  const walked = new WeakMap<readonly LngLat[], Map<string, readonly T[]>>();
  return (line, ring, withinM, stepM) => {
    if (!bboxesOverlap(lineBounds(line), passBounds(ring, withinM, stepM))) return [];
    const key = `${withinM} ${stepM} ${ring.join(' ')}`;
    const kept = walked.get(line)?.get(key);
    if (kept) return kept;
    const runs = walk(line, ring, withinM, stepM);
    walked.set(line, (walked.get(line) ?? new Map<string, readonly T[]>()).set(key, runs));
    return runs;
  };
}
