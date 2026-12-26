import { useEffect, useRef, useState } from 'react';

import type { LngLat, Segment, SnapMode } from '@/shared/utils/geo';

import { readDraft, restoredState, useDraftSaving } from './draft';
import { changedAgo, readDraftAbout, type DraftAbout } from './draft-about';
import type { DrawRefs } from './draw-context';
import type { AreaTarget, Borrow, DrawnUpload, Target } from './drawing-types';
import type { StationEntryPoints } from './station-entry-points';

interface KeptDrawing {
  drawing: boolean;
  controlPoints: LngLat[];
  segments: Segment[];
  target: Target;
  area: AreaTarget | null;
  borrow: Borrow | null;
  upload: DrawnUpload | null;
  station: StationEntryPoints | null;
  freehand: boolean;
  moving: boolean;
}

interface KeptDrawingActions {
  setDrawing: (isDrawing: boolean) => void;
  setTarget: (target: Target) => void;
  setArea: (area: AreaTarget | null) => void;
  setBorrow: (borrow: Borrow | null) => void;
  setUpload: (upload: DrawnUpload | null) => void;
  setFreehandState: (isStraight: boolean) => void;
  setMovingState: (isMoving: boolean) => void;
  writePoints: (points: LngLat[]) => void;
  writeSegments: (segments: Segment[]) => void;
  writeStation: (station: StationEntryPoints | null) => void;
  resolveGaps: (from: number, modes: SnapMode[]) => Promise<void>;
  isStandIn: (s: Segment) => boolean;
}

/** A drawing brought back from this device, as it was then. */
interface BroughtBack {
  points: LngLat[];
  /** When it was last changed; null for one an older build kept, which does not say. */
  savedAt: number | null;
  /** How long ago that was, when it came back; null when it does not say. */
  ago: string | null;
}

/**
 * Keeps the drawing on this device (draft.ts) and brings it back once, as the page opens. Gives
 * back that it was brought back, until its points are changed.
 */
export function useKeptDrawing(
  { area: areaRef, join: joinRef }: Pick<DrawRefs, 'area' | 'join'>,
  state: KeptDrawing,
  actions: KeptDrawingActions,
): BroughtBack | null {
  const {
    setDrawing,
    setTarget,
    setArea,
    setBorrow,
    setUpload,
    setFreehandState,
    setMovingState,
    writePoints,
    writeSegments,
    writeStation,
    resolveGaps,
    isStandIn,
  } = actions;
  const [broughtBack, setBroughtBack] = useState<BroughtBack | null>(null);
  // Once per page: StrictMode runs effects twice in development, asking for every pending gap twice.
  const restoredRef = useRef(false);

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const d = readDraft();
    if (!d) return;
    const about = readDraftAbout();
    const restored = restoredState(d);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the draft is read from storage once per page, together with the router requests for its pending gaps below; lazy initial state would split the two and change useDraftSaving's first run
    setBroughtBack({
      points: restored.controlPoints,
      savedAt: about?.savedAt ?? null,
      ago: about && changedAgo(about.savedAt, Date.now()),
    });
    setArea(restored.area);
    areaRef.current = restored.area;
    writePoints(restored.controlPoints);
    writeSegments(restored.segments);
    setTarget(restored.target);
    setBorrow(restored.borrow);
    setUpload(restored.upload);
    writeStation(restored.station);
    joinRef.current = restored.join;
    setFreehandState(about?.tool === 'draw');
    setMovingState(about?.tool === 'move');
    setDrawing(true);

    // Gaps still waiting for the router when the page went away: their answers
    // went with it, so ask again, adjacent ones in one request.
    for (const [from, to] of restored.pendingRuns) {
      void resolveGaps(from, new Array<SnapMode>(to - from + 1).fill('snapped'));
    }
  }, [
    areaRef,
    joinRef,
    setDrawing,
    setTarget,
    setArea,
    setBorrow,
    setUpload,
    setFreehandState,
    setMovingState,
    writePoints,
    writeSegments,
    writeStation,
    resolveGaps,
  ]);

  const { freehand, moving, ...kept } = state;
  const isAsItWas = broughtBack !== null && broughtBack.points === state.controlPoints;
  const savedAt = isAsItWas ? broughtBack.savedAt : null;
  useDraftSaving({ ...kept, tool: toolInHand(freehand, moving), savedAt }, joinRef, isStandIn);
  return isAsItWas ? broughtBack : null;
}

function toolInHand(isFreehand: boolean, isMoving: boolean): DraftAbout['tool'] {
  if (isMoving) return 'move';
  return isFreehand ? 'draw' : 'snap';
}
