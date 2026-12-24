import { useCallback } from 'react';

import type { LngLat, Segment, SnapMode } from '@/shared/utils/geo';

import { reverseDrawing } from './borrow';
import type { DrawRefs } from './draw-context';
import { waitingRuns } from './drawing-edits';
import type { Snapshot } from './history';

/**
 * The edits that change how the line runs without moving a point: its stretches turned between
 * following the streets and going straight, and the whole line turned round. Each is one step of
 * the history, and none is made while a press holds the drawing.
 */
export function useLineTurns(
  refs: Pick<DrawRefs, 'points' | 'segments' | 'area' | 'join' | 'borrow' | 'pendingOut'> &
    Pick<DrawRefs, 'holding' | 'selected' | 'turned'>,
  actions: {
    record: () => Snapshot;
    resolveGaps: (first: number, modes: SnapMode[]) => Promise<void>;
    writePoints: (pts: LngLat[]) => void;
    writeSegments: (next: Segment[]) => void;
    writeSelection: (next: number[]) => void;
    showHandlesAt: (i: number | null) => void;
    isStandIn: (s: Segment) => boolean;
    markStandIn: (s: Segment) => void;
    resumeWaiting: () => void;
    setIsTurned: (isTurned: boolean) => void;
  },
) {
  // Named as a ref, so it reads as the ref it is.
  const pendingOutRef = refs.pendingOut;
  const { record, resolveGaps, writePoints, writeSegments, writeSelection } = actions;
  const { showHandlesAt, isStandIn, markStandIn, resumeWaiting, setIsTurned } = actions;

  /** The stretches `gaps` made to run as `mode`, in one edit; the ones that already do are left. */
  const setStretches = useCallback(
    async (gaps: readonly number[], mode: SnapMode) => {
      if (refs.holding.current || refs.area.current) return;
      const segments = refs.segments.current;
      const changing = new Set(
        gaps.map((gap) => segments.at(gap)).filter((s) => s !== undefined && s.snap !== mode),
      );
      if (changing.size === 0) return;
      record();
      // Side by side, they are asked of the router in one request.
      const runs = waitingRuns(segments, (s) => changing.has(s));
      await Promise.all(
        runs.map(([from, to]) => resolveGaps(from, new Array<SnapMode>(to - from + 1).fill(mode))),
      );
    },
    [refs, record, resolveGaps],
  );

  /**
   * Flip one stretch between routed and straight. This is the escape hatch for a stretch the
   * router refuses, and the retry for one where it failed.
   */
  const toggleSegment = useCallback(
    (gap: number) =>
      setStretches([gap], refs.segments.current[gap]?.snap === 'freehand' ? 'snapped' : 'freehand'),
    [refs, setStretches],
  );

  /**
   * The line turned round: its last point becomes its first, and its two ends' places change over
   * with it. The roads stay the ones drawn, never asked of the router again. Not a line that took
   * part of a saved one, whose start or end is that line's.
   */
  const reverse = useCallback(() => {
    if (refs.holding.current || refs.area.current) return;
    if (refs.borrow.current || refs.join.current || refs.points.current.length < 2) return;
    record();
    const drawn = refs.segments.current;
    const turned = reverseDrawing(refs.points.current, drawn);
    // A stretch still waiting for its road waits on, asked for the way it now runs.
    turned.segments.forEach((s, i) => {
      if (isStandIn(drawn[drawn.length - 1 - i])) markStandIn(s);
    });
    const last = refs.points.current.length - 1;
    const picked = refs.selected.current.map((i) => last - i).reverse();
    setIsTurned(!refs.turned.current);
    pendingOutRef.current = null;
    writePoints(turned.controlPoints);
    writeSegments(turned.segments);
    writeSelection(picked);
    showHandlesAt(null);
    resumeWaiting();
  }, [
    refs,
    pendingOutRef,
    record,
    isStandIn,
    markStandIn,
    setIsTurned,
    writePoints,
    writeSegments,
    writeSelection,
    showHandlesAt,
    resumeWaiting,
  ]);

  return { setStretches, toggleSegment, reverse };
}
