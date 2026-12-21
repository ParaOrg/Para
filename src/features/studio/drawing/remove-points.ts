import type { LngLat, Segment, SnapMode } from '@/shared/utils/geo';

import { mergeAcross } from './curves';
import type { GapRequest } from './draw-gestures';
import { straightSegment } from './snap';

/** Several points removed: what the drawing becomes, and the gaps the router must be asked for. */
export interface PointsEdit {
  points: LngLat[];
  segments: Segment[];
  /** One request per run of adjacent rejoined gaps. */
  resolve: GapRequest[];
}

/**
 * Remove the points at `indices`, as removeAt (drawing-edits.ts) removes one: the line rejoins
 * across each run of removed points in one stretch, which follows the streets if any stretch
 * there did and is straight only if every one was, a curve keeping its outer handles. Points
 * removed from either end take their stretches with them and ask for nothing. Every point and
 * segment kept is the very object given: the join point is held by identity.
 */
export function removePoints(
  points: readonly LngLat[],
  segments: readonly Segment[],
  indices: readonly number[],
): PointsEdit {
  const gone = new Set(indices);
  const kept = points.flatMap((_, i) => (gone.has(i) ? [] : [i]));
  const next: Segment[] = [];
  const resolve: GapRequest[] = [];
  kept.slice(1).forEach((to, gap) => {
    const from = kept[gap];
    if (to === from + 1) {
      next.push(segments[from]);
      return;
    }
    const modes = segments
      .slice(from, to)
      .map((s) => s?.snap)
      .filter((m) => m !== undefined);
    const mode: SnapMode =
      modes.length > 0 && modes.every((m) => m === 'freehand') ? 'freehand' : 'snapped';
    next.push(
      mergeAcross(segments[from], segments[to - 1], points[from], points[to]) ??
        straightSegment(points[from], points[to]),
    );
    const last = resolve.at(-1);
    if (last && last.from + last.modes.length === gap) last.modes.push(mode);
    else resolve.push({ from: gap, modes: [mode] });
  });
  return { points: kept.map((i) => points[i]), segments: next, resolve };
}
