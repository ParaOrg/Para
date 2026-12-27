import { useCallback, useEffect, useState, type RefObject } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import type { FollowOffer } from './drawing-types';
import type { Snapshot } from './history';

/** How long Put back is offered after the point bar's Delete. */
const PUT_BACK_MS = 6000;

/**
 * The point bar's half of the drawing's edits: its Delete of every point
 * selected (by button, or by Delete or Backspace), the Put back it offers for
 * a while after, and the offer to follow a saved line a finger's tap just
 * added a point on (selection-card.tsx shows Delete, strip-note.tsx the offers; a
 * finger's tap or long-press, or a mouse's click on a point, opens the bar,
 * use-draw-events.ts). Put back is
 * that Delete's Undo (use-history.ts), offered while it is still the edit the
 * next Undo takes. The drawing's refs and mutators are passed in, not owned,
 * as useGapResolver's are. Which points are selected stays the hook's
 * (`select` clears on every point count change, in writePoints).
 */
export function usePointBar(
  refs: {
    points: RefObject<LngLat[]>;
    selected: RefObject<number[]>;
    follow: RefObject<((directionIds: string[], at: LngLat, offered?: LngLat) => void) | undefined>;
  },
  actions: {
    deletePoints: (indices: readonly number[]) => Promise<void>;
    /** The history's entry the next Undo takes, read between renders. */
    latest: () => Snapshot | null;
    /** Whether it undid anything: none while a press holds the drawing. */
    undo: () => boolean;
  },
  state: { controlPoints: LngLat[]; nextUndo: Snapshot | null },
) {
  const { points: cpRef, selected: selectedRef, follow: followRef } = refs;
  const { deletePoints, latest, undo } = actions;
  const { controlPoints, nextUndo } = state;

  /** The point bar's last Delete: its history entry, and how many points it took. */
  const [deleted, setDeleted] = useState<{ entry: Snapshot; count: number } | null>(null);
  /**
   * A finger tap that added a point on a saved line offers to follow that
   * line instead: the lines under it, where, and the point the tap added.
   */
  const [followOffer, setFollowOffer] = useState<FollowOffer | null>(null);

  /** The point bar's Delete: every point selected goes, and can be put back for a while. */
  const deleteSelected = useCallback(() => {
    const indices = selectedRef.current;
    if (indices.length === 0) return;
    const before = latest();
    void deletePoints(indices);
    // A hotspot's refused delete records nothing, and offers nothing to put back.
    const entry = latest();
    if (entry && entry !== before) setDeleted({ entry, count: indices.length });
  }, [selectedRef, latest, deletePoints]);

  const putBack = useCallback(() => {
    // Refused while a press holds the drawing: the offer stays for when it lets go.
    if (!deleted || latest() !== deleted.entry || !undo()) return;
    setDeleted(null);
  }, [deleted, latest, undo]);

  // Put back is offered for a few seconds after the Delete.
  useEffect(() => {
    if (!deleted) return;
    const t = setTimeout(() => setDeleted(null), PUT_BACK_MS);
    return () => clearTimeout(t);
  }, [deleted]);

  /**
   * Take the follow offer: the line is followed from where the tap was, and
   * the point the tap added goes only once the join goes ahead (`connect`),
   * so a refused follow leaves the drawing as it was.
   */
  const takeFollowOffer = useCallback(() => {
    const o = followOffer;
    setFollowOffer(null);
    if (!o || cpRef.current[cpRef.current.length - 1] !== o.point) return;
    followRef.current?.(o.ids, o.at, o.point);
  }, [followOffer, cpRef, followRef]);

  /** What reset does to the bar: no Delete to put back, no offer to take. */
  const clear = useCallback(() => {
    setDeleted(null);
    setFollowOffer(null);
  }, []);

  const canPutBack = deleted !== null && nextUndo === deleted.entry;
  return {
    deleteSelected,
    putBack,
    /** Whether the last Delete can still be put back. */
    canPutBack,
    /** How many points the Delete that Put back would undo took; 0 when there is none. */
    deletedCount: canPutBack ? deleted.count : 0,
    /** The lines a finger tap just added a point on, while that point is still the last. */
    followOffer:
      followOffer && controlPoints[controlPoints.length - 1] === followOffer.point
        ? followOffer
        : null,
    /** The setter itself, so the events' actions keep one identity. */
    setFollowOffer,
    takeFollowOffer,
    clear,
  };
}
