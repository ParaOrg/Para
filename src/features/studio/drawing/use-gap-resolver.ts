import { useCallback, useRef, type RefObject } from 'react';

import type { LngLat, Segment, SnapMode } from '@/shared/utils/geo';

import { bend } from './curves';
import { waitingRuns } from './drawing-edits';
import type { AreaTarget } from './drawing-types';
import { useRouterRequests } from './use-router-requests';

/**
 * The drawing's segments and the router's answers for them. Straight
 * stand-ins are drawn while the router is asked, and while a point is
 * dragged; an answer is written only where its stand-in still is, no U-turn
 * is ever reported against one, and none can be saved. A request whose
 * stand-ins are all gone is called off (use-router-requests.ts).
 *
 * The drawing's refs are passed in, not owned: the map's handlers read them
 * (useDrawEvents) and every mutator writes them synchronously.
 */
export function useGapResolver(
  refs: {
    points: RefObject<LngLat[]>;
    segments: RefObject<Segment[]>;
    area: RefObject<AreaTarget | null>;
  },
  setSegments: (next: Segment[]) => void,
) {
  // Named as refs, so they read as the refs they are.
  const { points: pointsRef, segments: segmentsRef, area: areaRef } = refs;
  const { snapping, callOff, ask, answerOf, isAsked } = useRouterRequests();
  const standInRef = useRef(new WeakSet<Segment>());

  const writeSegments = useCallback(
    (next: Segment[]) => {
      segmentsRef.current = next;
      setSegments(next);
      callOff(next);
    },
    [segmentsRef, setSegments, callOff],
  );

  /** An answer goes wherever its stand-in is by now, if it is still on the line. */
  const writeAnswer = useCallback(
    (standIn: Segment, answer: Segment) => {
      const at = segmentsRef.current.indexOf(standIn);
      if (at === -1) return;
      const next = [...segmentsRef.current];
      next[at] = answer;
      writeSegments(next);
    },
    [segmentsRef, writeSegments],
  );

  /**
   * Resolve the gaps that start at control point `first`, one per mode given.
   *
   * Adjacent routed gaps go to the router as one request. Until it answers,
   * each shows a straight stand-in, and the answer is written wherever that
   * stand-in is by then: moved along if a point was inserted or deleted before
   * it, dropped if it is gone (the point dragged again, the stretch
   * straightened, the point undone, another route opened) — in which case the
   * request is called off too.
   */
  const resolveGaps = useCallback(
    async (first: number, modes: SnapMode[]) => {
      const pts = pointsRef.current.slice(first, first + modes.length + 1);
      if (modes.length === 0 || pts.length < modes.length + 1) return;

      // A hotspot's edges are never routed: it is an outline, not a path.
      const routed = modes.map((mode) => mode === 'snapped' && !areaRef.current);
      const next = [...segmentsRef.current];
      const standIns = modes.map((_, k) => {
        if (!routed[k]) {
          // A Draw stretch keeps its bend: its handles, its ends where they are now.
          next[first + k] = bend(segmentsRef.current[first + k], pts[k], pts[k + 1]);
          return null;
        }
        const seg: Segment = { snap: 'snapped', coordinates: [pts[k], pts[k + 1]] };
        standInRef.current.add(seg);
        next[first + k] = seg;
        return seg;
      });
      writeSegments(next);

      // Runs of adjacent routed gaps, as [from, to] offsets from `first`; each is
      // one request, and holds routed gaps only, each with its stand-in.
      const runs: [number, number][] = [];
      routed.forEach((r, k) => {
        if (!r) return;
        const last = runs[runs.length - 1];
        if (last && last[1] === k - 1) last[1] = k;
        else runs.push([k, k]);
      });
      await Promise.all(
        runs.map(([a, b]) =>
          ask(
            pts.slice(a, b + 2),
            standIns.slice(a, b + 1).filter((s) => s !== null),
            writeAnswer,
          ),
        ),
      );
    },
    [pointsRef, segmentsRef, areaRef, ask, writeAnswer, writeSegments],
  );

  /** `segments` with each stand-in the router has answered since replaced by its answer. */
  const settled = useCallback(
    (segments: Segment[]) => segments.map((s) => (s && answerOf(s)) ?? s),
    [answerOf],
  );

  /**
   * Asks again for the stand-ins on the line that nothing answered and no request is out for,
   * each run of them in one request, as the very stand-ins: Undo or Redo brought them back.
   */
  const resumeWaiting = useCallback(() => {
    const isWaiting = (s: Segment) =>
      s.snap === 'snapped' && standInRef.current.has(s) && !isAsked(s);
    const segments = segmentsRef.current;
    for (const [from, to] of waitingRuns(segments, isWaiting)) {
      void ask(pointsRef.current.slice(from, to + 2), segments.slice(from, to + 1), writeAnswer);
    }
  }, [pointsRef, segmentsRef, ask, isAsked, writeAnswer]);

  /** Whether a segment is a stand-in: drawn straight, the router's answer not in. */
  const isStandIn = useCallback((s: Segment) => standInRef.current.has(s), []);
  /** Marks a rubber-banded segment (a drag) as a stand-in until it is routed. */
  const markStandIn = useCallback((s: Segment) => {
    standInRef.current.add(s);
  }, []);

  return {
    snapping,
    writeSegments,
    resolveGaps,
    isStandIn,
    markStandIn,
    settled,
    resumeWaiting,
  };
}
