import { useCallback, useMemo } from 'react';

import { joinSegments, lineLength, type LngLat, type Segment } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import type { AreaTarget } from './drawing-types';
import { findUTurns } from './uturns';

interface DrawnLine {
  segments: Segment[];
  area: AreaTarget | null;
  isStandIn: (s: Segment) => boolean;
}

/** What the drawn line is, read off its stretches and never stored beside them. */
export function useLineReads(
  { points: pointsRef, segments: segmentsRef, join: joinRef }: DrawRefs,
  { segments, area, isStandIn }: DrawnLine,
) {
  const line = useMemo(() => joinSegments(segments), [segments]);
  const waiting = useMemo(
    () => segments.filter((s) => !!s && isStandIn(s)).length,
    [segments, isStandIn],
  );
  return {
    line,
    metres: useMemo(() => lineLength(line), [line]),
    /** Control points where the route turns back on itself. Shown, never changed. */
    uTurns: useMemo(
      () => (area ? [] : findUTurns(segments, isStandIn)),
      [segments, area, isStandIn],
    ),
    /** The stretches still a stand-in, waiting for the router. */
    waiting,
    /** A stand-in is still on the line: not road geometry yet, so not ready to save. */
    unresolved: waiting > 0,
    /** The line as it is now, between renders, without its last point when that is `drop`. */
    lineNow: useCallback(
      (drop?: LngLat) => {
        const last = pointsRef.current.at(-1);
        const drawn = segmentsRef.current;
        return joinSegments(drop && last === drop ? drawn.slice(0, -1) : drawn);
      },
      [pointsRef, segmentsRef],
    ),
    /**
     * Whether new points go in ahead of a kept borrowed end (Extend's keep of the end): the
     * drawing ends on another line, so it is never a loop. Every change to the join comes with
     * new points, so a render asking this sees it.
     */
    hasJoin: useCallback(
      () => joinRef.current !== null && pointsRef.current.includes(joinRef.current),
      [joinRef, pointsRef],
    ),
  };
}
