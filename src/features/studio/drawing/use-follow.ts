import { coarsePointer } from '@/features/routes/map/tap';
import type { HotspotRow } from '@/features/routes/model/hotspots';
import { travelLine } from '@/features/routes/model/ride';
import {
  isDrawn,
  isLoop,
  directionLine,
  type DirectionDrawing,
  type DirectionRow,
} from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { lineToFollow } from './borrow';
import type { Drawing } from './use-drawing';
import { drawingToEdit } from '../data/drawing-to-edit';
import { withDrawing } from '../data/live';
import { useReadRouteDraft } from '../data/use-route-to-edit-query';
import { useReadApprovedDrawing } from '../data/use-stored-drawing';

/** What a right-click on an ikot's line says: it is not followed. */
export const NO_END_TO_FOLLOW = 'An ikot has no end to go on from.';

interface FollowTarget {
  destinationHotspotId: string | null;
  placeOfHotspot: (id: string | null) => string | null;
}

/**
 * Two ways a saved direction comes into the drawing: `opening` reads its
 * drawing (the list carries none) and hands it on, and `onFollow` — a
 * right-click on saved lines while drawing — joins the one going the way the
 * drawing goes and follows it to its end. Problems are notices.
 */
export function useFollow({
  draw,
  directions,
  hotspots,
  target,
  setNotice,
}: {
  draw: Drawing;
  directions: DirectionRow[];
  hotspots: HotspotRow[];
  target: FollowTarget;
  setNotice: (notice: { kind: 'problem'; text: string }) => void;
}) {
  const readRouteDraft = useReadRouteDraft();
  const readApproved = useReadApprovedDrawing();
  /**
   * A right-click on saved lines while drawing, or a finger's Follow chip
   * (strip-note.tsx): join the one going the way
   * the drawing goes — preferring one that ends where the drawing is headed —
   * and follow it to its end. The two directions of a route often share a
   * road, so the click may land on both.
   */
  const onFollow = (ids: string[], at: LngLat, offered?: LngLat) => {
    const gate = draw.joinGate();
    if (!gate.go) {
      if (gate.problem) setNotice({ kind: 'problem', text: gate.problem });
      return;
    }
    const home = target.placeOfHotspot(target.destinationHotspotId);
    const candidates = ids
      .map((id) => directions.find((v) => v.id === id))
      .filter((v): v is DirectionRow => !!v && isDrawn(v));
    // An ikot has no end to go on from, and no way the drawing goes to follow it.
    const followable = candidates.filter((v) => !isLoop(v));
    if (candidates.length > 0 && followable.length === 0) {
      setNotice({ kind: 'problem', text: NO_END_TO_FOLLOW });
      return;
    }
    const options = followable.map((v) => ({
      v,
      travel: travelLine(v, hotspots),
      endsAtDestination:
        home !== null &&
        target.placeOfHotspot(v.reversed ? v.route.headHotspotId : v.route.tailHotspotId) === home,
    }));
    // The line now, without the point an offer would drop: the render's
    // `draw.line` is a step behind the edits that led here.
    const choice = lineToFollow(options, draw.lineNow(offered), at);
    if (!choice) return;
    if ('against' in choice) {
      setNotice({
        kind: 'problem',
        text: `${choice.against.v.name} runs the other way here. ${coarsePointer() ? 'Follow' : 'Right-click'} a line going the way you are drawing.`,
      });
      return;
    }
    const v = choice.follow.v;
    const backwards = choice.follow.travel[0] !== directionLine(v)[0];
    void opening(v, (d) => {
      const problem = draw.connect(d, at, backwards, gate.points, offered);
      if (problem) setNotice({ kind: 'problem', text: problem });
    });
  };

  /**
   * A direction's drawing is not in the list (live.ts DIRECTION_SELECT): read
   * it for the one being opened, then hand it to the tool. A read that fails
   * is a notice, and the tool is never started on an empty drawing. To edit,
   * the line is the editor's own draft of it when there is one
   * (drawing-to-edit.ts); to extend or follow, the approved line, which is
   * what a borrowed line names.
   */
  const opening = async (
    v: DirectionRow,
    then: (d: DirectionDrawing) => void,
    { isToEdit = false }: { isToEdit?: boolean } = {},
  ) => {
    try {
      then(await (isToEdit ? drawingToEdit(v, readRouteDraft, readApproved) : withDrawing(v)));
    } catch (e) {
      setNotice({
        kind: 'problem',
        text: `Couldn't open ${v.name ?? 'this direction'}: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  };

  return { onFollow, opening };
}
