import { useCallback, useRef, useState } from 'react';

import type { LngLat, Segment } from '@/shared/utils/geo';

import type { DrawRefs } from './draw-context';
import type { Borrow } from './drawing-types';
import { NO_HISTORY, recorded, redone, undone, type History, type Snapshot } from './history';

/**
 * The drawing's Undo and Redo, through every edit in order: a point added, inserted, deleted
 * (one or several) or moved, a stretch turned straight or back to the streets, a curve reshaped,
 * a saved line joined. Each edit records the drawing as it was (`record`); Undo writes that back,
 * keeping the drawing it leaves for Redo, and a new edit ends what Redo could put back. The
 * history is of one drawing: it starts empty whenever a line is begun or opened (`clear`), so
 * Undo never crosses a save or a load.
 *
 * A stretch comes back as it is now: one the router has answered since, as its road; one whose
 * request an edit called off, asked for again (use-gap-resolver.ts). The drawing's refs and
 * mutators are passed in, not owned, as useGapResolver's are.
 */
export function useHistory(
  refs: Pick<DrawRefs, 'points' | 'segments' | 'join' | 'borrow' | 'pendingOut' | 'holding'>,
  actions: {
    writePoints: (pts: LngLat[]) => void;
    writeSegments: (next: Segment[]) => void;
    setBorrow: (b: Borrow | null) => void;
    settled: (segments: Segment[]) => Segment[];
    resumeWaiting: () => void;
  },
) {
  // Named as refs, so they read as the refs they are.
  const {
    points: pointsRef,
    segments: segmentsRef,
    join: joinRef,
    borrow: borrowRef,
    pendingOut: pendingOutRef,
    holding: holdingRef,
  } = refs;
  const { writePoints, writeSegments, setBorrow, settled, resumeWaiting } = actions;
  const historyRef = useRef<History>(NO_HISTORY);
  const [history, setHistory] = useState<History>(NO_HISTORY);
  /** holdingRef as state, for the toolbar's Undo and Redo to rest while a press holds. */
  const [isHolding, setIsHolding] = useState(false);

  const write = useCallback((next: History) => {
    historyRef.current = next;
    setHistory(next);
  }, []);

  /** The drawing as it is now. */
  const snapshot = useCallback(
    (): Snapshot => ({
      points: pointsRef.current,
      segments: segmentsRef.current,
      join: joinRef.current,
      borrow: borrowRef.current,
      pendingOut: pendingOutRef.current,
    }),
    [pointsRef, segmentsRef, joinRef, borrowRef, pendingOutRef],
  );

  /**
   * An edit is about to be made: the drawing as it is now (or `before`, taken when a drag
   * began) is what its Undo puts back. Returns that entry, for Put back to know its own
   * (use-point-bar.ts).
   */
  const record = useCallback(
    (before: Snapshot = snapshot()) => {
      write(recorded(historyRef.current, before));
      return before;
    },
    [snapshot, write],
  );

  const restore = useCallback(
    (s: Snapshot) => {
      joinRef.current = s.join;
      borrowRef.current = s.borrow;
      setBorrow(s.borrow);
      writePoints(s.points);
      writeSegments(settled(s.segments));
      // After writePoints, which keeps a lone smooth point's handle: the snapshot's is exact.
      pendingOutRef.current = s.pendingOut;
      resumeWaiting();
    },
    [
      joinRef,
      borrowRef,
      pendingOutRef,
      setBorrow,
      writePoints,
      writeSegments,
      settled,
      resumeWaiting,
    ],
  );

  /**
   * A press holds the drawing, or lets it go (draw-context.ts, grab): while it holds, a drag or a
   * box keeps indices into the drawing as it is, so Undo and Redo do nothing.
   */
  const hold = useCallback(
    (isHeld: boolean) => {
      holdingRef.current = isHeld;
      setIsHolding(isHeld);
    },
    [holdingRef],
  );

  /** Takes back the last edit; whether it did (none while held, or with nothing to take). */
  const undo = useCallback((): boolean => {
    if (holdingRef.current) return false;
    const step = undone(historyRef.current, snapshot());
    if (!step) return false;
    write(step.history);
    restore(step.restore);
    return true;
  }, [holdingRef, snapshot, write, restore]);

  const redo = useCallback(() => {
    if (holdingRef.current) return;
    const step = redone(historyRef.current, snapshot());
    if (!step) return;
    write(step.history);
    restore(step.restore);
  }, [holdingRef, snapshot, write, restore]);

  /** No history: a drawing begun, a line opened, or Extend's part kept. */
  const clear = useCallback(() => write(NO_HISTORY), [write]);

  /** The entry the next Undo takes, read between renders. */
  const latest = useCallback(() => historyRef.current.past.at(-1) ?? null, []);

  return {
    snapshot,
    record,
    undo,
    redo,
    clear,
    latest,
    hold,
    canUndo: history.past.length > 0 && !isHolding,
    canRedo: history.future.length > 0 && !isHolding,
    /** The entry the next Undo takes, as of this render. */
    nextUndo: history.past.at(-1) ?? null,
  };
}
