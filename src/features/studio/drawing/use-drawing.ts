import type { MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { DirectionDrawing } from '@/features/routes/model/routes';
import {
  joinSegments,
  lineLength,
  type LngLat,
  type Segment,
  type SnapMode,
} from '@/shared/utils/geo';

import { curveSegment, keptFirstHandle, mirror, outHandle } from './curves';
import { clearDraft, readDraft, restoredState, useDraftSaving } from './draft';
import { useDrawArrows } from './draw-arrows';
import type { DrawActions } from './draw-context';
import { useDrawLayers } from './draw-layers';
import { addBeforeJoin, canDeleteFrom, insertInGap, removeAt, ringSegments } from './drawing-edits';
import type {
  AreaTarget,
  Borrow,
  DrawingStart,
  HotspotKind,
  PendingOut,
  Picking,
  Target,
} from './drawing-types';
import { removePoints } from './remove-points';
import { toggled, withAdded } from './selection';
import type { ReadHotspots } from './tap-point';
import { useCursorLine } from './use-cursor-line';
import { useDrawEvents } from './use-draw-events';
import { useDrawRendering } from './use-draw-rendering';
import { useGapResolver } from './use-gap-resolver';
import { useGhostDot } from './use-ghost-dot';
import { useHistory } from './use-history';
import { useLineBorrowing } from './use-line-borrowing';
import { usePointBar } from './use-point-bar';
import { useRestCursor } from './use-rest-cursor';
import { useSnapPreview } from './use-snap-preview';
import { findUTurns } from './uturns';

/**
 * The drawing tool: a route's control points and the road between them, or a
 * hotspot's outline, from the first click to the save. This file keeps the
 * state, the refs the map's handlers read, the edits as thin callers and the
 * modes, and wires the rest together. Its types are drawing-types.ts and the
 * array arithmetic behind the edits drawing-edits.ts; Undo and Redo are
 * use-history.ts; the point bar's Delete, Put back and follow offer are
 * use-point-bar.ts, Extend's keep and the right-click's join
 * use-line-borrowing.ts; what it paints is the draw-*
 * layers (draw-layers.ts), fed by use-draw-rendering.ts; how the pointer
 * drives it is use-draw-events.ts, the router's answers use-gap-resolver.ts, and
 * the draft on this device draft.ts.
 */

export type Drawing = ReturnType<typeof useDrawing>;

export function useDrawing(
  map: MapLibreMap | null,
  opts: {
    /**
     * A right-click on saved lines while drawing a route: the directions under
     * it and where. The studio decides which one is meant and calls `connect`.
     */
    onFollow?: (directionIds: string[], at: LngLat, offered?: LngLat) => void;
    /** The saved hotspots, read at each tap or drop: a point may go to a small box's centre. */
    hotspots?: ReadHotspots;
  } = {},
) {
  const [drawing, setDrawing] = useState(false);
  const [controlPoints, setControlPoints] = useState<LngLat[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [freehand, setFreehandState] = useState(false);
  /** Move: clicks select and drag points, handles and the line, and never add a point. */
  const [moving, setMovingState] = useState(false);
  /** What a save will write to: an existing direction, a new direction on an
   *  existing route, or (both null) a brand-new route. */
  const [target, setTarget] = useState<Target>({ routeId: null, directionId: null });
  /** Non-null while tracing a hotspot rather than a route. */
  const [area, setArea] = useState<AreaTarget | null>(null);
  /** Non-null once part of a saved direction has been taken over (Extend). */
  const [borrow, setBorrow] = useState<Borrow | null>(null);
  /** The upload the drawing began from, or null. Every way a drawing begins sets it (begin). */
  const [uploadId, setUploadId] = useState<string | null>(null);
  /** Non-null while choosing where a new route leaves a saved direction. */
  const [picking, setPicking] = useState<Picking | null>(null);
  /** The points selected, ascending: one tapped or clicked, more with Shift or Ctrl/⌘. */
  const [selected, setSelected] = useState<number[]>([]);
  /** The point whose handles show: the one the mouse pressed, as a pen tool selects it. */
  const [handlesAt, setHandlesAt] = useState<number | null>(null);

  // Map event handlers are registered once and must always see current state,
  // so every mutator updates these refs synchronously.
  const cpRef = useRef<LngLat[]>([]);
  const segRef = useRef<Segment[]>([]);
  const freehandRef = useRef(false);
  const movingRef = useRef(false);
  const areaRef = useRef<AreaTarget | null>(null);
  const pickingRef = useRef<Picking | null>(null);
  /**
   * The point where a kept *end* begins, when a new route joins a saved one
   * there. New clicks go in just before it rather than after the last point,
   * so the owner draws forwards — from where the jeep starts to where it
   * joins — and the line stays joined to the borrowed end the whole time.
   * Held by identity: a drag replaces it (see onDragMove); deleting it
   * returns the drawing to plain appending.
   */
  const joinRef = useRef<LngLat | null>(null);
  /** The handle the last point, placed smooth, sends the stretch still to come. */
  const pendingOutRef = useRef<PendingOut | null>(null);
  /** Whether a press holds the drawing: Undo and Redo wait (draw-context.ts, grab). */
  const holdingRef = useRef(false);
  const borrowRef = useRef<Borrow | null>(null);
  const followRef = useRef(opts.onFollow);
  const hotspotsRef = useRef(opts.hotspots);
  // The refs that mirror state or a prop also follow it on every commit, for
  // the setters that write no ref (setFreehand, setBorrow): in a layout effect,
  // before the map can fire another event, not during render, where a render
  // React throws away would leave its values behind.
  useLayoutEffect(() => {
    freehandRef.current = freehand;
    movingRef.current = moving;
    areaRef.current = area;
    pickingRef.current = picking;
    borrowRef.current = borrow;
    followRef.current = opts.onFollow;
    hotspotsRef.current = opts.hotspots;
  });
  const selectedRef = useRef<number[]>([]);
  /** Every ref above, in one object: what the map's handlers and the drawing's parts read. */
  const drawRefs = useMemo(
    () => ({
      points: cpRef,
      segments: segRef,
      area: areaRef,
      picking: pickingRef,
      join: joinRef,
      borrow: borrowRef,
      follow: followRef,
      hotspots: hotspotsRef,
      selected: selectedRef,
      freehand: freehandRef,
      moving: movingRef,
      pendingOut: pendingOutRef,
      holding: holdingRef,
    }),
    [],
  );

  // The segments and the router's answers for them.
  const gaps = useGapResolver(drawRefs, setSegments);
  const { writeSegments, resolveGaps, isStandIn, markStandIn, settled, resumeWaiting } = gaps;

  const showHandlesAt = useCallback((i: number | null) => setHandlesAt(i), []);

  /** Snap (false) or Draw (true) for the stretches to come; either leaves Move. */
  const setFreehand = useCallback((isStraight: boolean) => {
    setFreehandState(isStraight);
    setMovingState(false);
  }, []);

  /** Move, where clicks select and drag but never add a point; or back to Snap | Draw. */
  const setMoving = useCallback((isMoving: boolean) => setMovingState(isMoving), []);

  /** With Shift or Ctrl/⌘ (`isAdding`), the handles stay only on a point selected alone. */
  const writeSelection = useCallback((next: number[], isAdding = false) => {
    selectedRef.current = next;
    setSelected(next);
    if (isAdding) setHandlesAt((at) => (next.length === 1 && next[0] === at ? at : null));
  }, []);
  /** Point `i` selected alone, or (null) none. */
  const select = useCallback(
    (i: number | null) => writeSelection(i === null ? [] : [i]),
    [writeSelection],
  );
  /** Shift+click or Ctrl/⌘+click: point `i` added to the selection, or taken out. */
  const toggleSelect = useCallback(
    (i: number) => writeSelection(toggled(selectedRef.current, i), true),
    [writeSelection],
  );
  /** A Shift+drag or Ctrl/⌘+drag box: its points added to the selection. */
  const selectAlso = useCallback(
    (indices: readonly number[]) => writeSelection(withAdded(selectedRef.current, indices), true),
    [writeSelection],
  );

  // A point added or taken away moves every index after it, so a selection
  // lasts only while the drawing keeps its number of points.
  const writePoints = useCallback(
    (pts: LngLat[]) => {
      if (pts.length !== cpRef.current.length) {
        select(null);
        showHandlesAt(null);
      }
      // Back to its first point alone: a smooth one keeps the handle it drew with.
      const first = pts.length === 1 && pts[0] === cpRef.current[0] ? pts[0] : null;
      const kept = first && keptFirstHandle(segRef.current[0], first);
      if (first && kept) pendingOutRef.current = { point: first, out: kept };
      cpRef.current = pts;
      setControlPoints(pts);
    },
    [select, showHandlesAt],
  );

  // Every edit below records the drawing as it was first, for Undo.
  const history = useHistory(drawRefs, {
    writePoints,
    writeSegments,
    setBorrow,
    settled,
    resumeWaiting,
  });
  const { record, clear: clearHistory } = history;

  const addPoint = useCallback(
    async (point: LngLat) => {
      record();
      const mode: SnapMode = freehandRef.current ? 'freehand' : 'snapped';
      const join = joinRef.current ? cpRef.current.indexOf(joinRef.current) : -1;
      if (join !== -1 && !areaRef.current) {
        // Before a borrowed end: the new point goes in just ahead of the join,
        // and both gaps it touches are new drawing.
        const edit = addBeforeJoin(cpRef.current, segRef.current, join, point, mode);
        writePoints(edit.points);
        writeSegments(edit.segments);
        if (edit.resolve) await resolveGaps(edit.resolve.from, edit.resolve.modes);
        return;
      }
      const prevLen = cpRef.current.length;
      const prev = cpRef.current[prevLen - 1];
      // After a smooth point, a Draw stretch leaves it along its handle.
      const out =
        mode === 'freehand' && !areaRef.current && prev
          ? outHandle(prev, segRef.current[prevLen - 2], pendingOutRef.current)
          : null;
      pendingOutRef.current = null;
      writePoints([...cpRef.current, point]);
      if (prevLen === 0) return;
      if (prev && out) {
        writeSegments([...segRef.current, curveSegment(prev, point, out, point)]);
        return;
      }
      await resolveGaps(prevLen - 1, [mode]);
    },
    [record, resolveGaps, writePoints, writeSegments],
  );

  /**
   * Draw's click and drag: a smooth point at `point`, its handles mirrored,
   * `out` the one toward the next stretch. The stretch in bends to it. Before
   * a borrowed end, or for a hotspot, it is a plain point.
   */
  const addSmoothPoint = useCallback(
    async (point: LngLat, out: LngLat) => {
      const hasJoin = !!joinRef.current && cpRef.current.includes(joinRef.current);
      if (!freehandRef.current || areaRef.current || hasJoin) return addPoint(point);
      record();
      const prevLen = cpRef.current.length;
      const prev = cpRef.current[prevLen - 1];
      const c1 = prev
        ? (outHandle(prev, segRef.current[prevLen - 2], pendingOutRef.current) ?? prev)
        : null;
      writePoints([...cpRef.current, point]);
      if (prev && c1)
        writeSegments([...segRef.current, curveSegment(prev, point, c1, mirror(out, point))]);
      pendingOutRef.current = { point, out };
      // Placed, it is the point selected: its handles stay shown, as a pen tool's do.
      showHandlesAt(cpRef.current.indexOf(point));
    },
    [addPoint, record, writePoints, writeSegments, showHandlesAt],
  );

  /**
   * A curve's handles reshaped: the stretches as they now bend. A smooth last
   * point then sends its next stretch the mirror of its handle in, or none
   * once it is a corner, never the handle the pen first gave it.
   */
  const reshape = useCallback(
    (next: readonly Segment[]) => {
      if (next === segRef.current) return;
      pendingOutRef.current = null;
      writeSegments([...next]);
    },
    [writeSegments],
  );

  /** Split a segment by dropping a new control point into it. */
  const insertPoint = useCallback(
    async (gap: number, point: LngLat) => {
      record();
      const edit = insertInGap(cpRef.current, segRef.current, gap, point);
      writePoints(edit.points);
      writeSegments(edit.segments);
      if (edit.resolve) await resolveGaps(edit.resolve.from, edit.resolve.modes);
    },
    [record, resolveGaps, writePoints, writeSegments],
  );

  /** Remove a point, its two stretches healed into one; a hotspot keeps 3; none while held. */
  const deletePoint = useCallback(
    async (idx: number) => {
      if (holdingRef.current || !canDeleteFrom(!!areaRef.current, cpRef.current.length)) return;
      record();
      const edit = removeAt(cpRef.current, segRef.current, idx);
      writePoints(edit.points);
      writeSegments(edit.segments);
      if (edit.resolve) await resolveGaps(edit.resolve.from, edit.resolve.modes);
    },
    [record, resolveGaps, writePoints, writeSegments],
  );

  /** Several points removed in one edit (remove-points.ts); a hotspot keeps 3, refusing it whole. */
  const deletePoints = useCallback(
    async (indices: readonly number[]) => {
      const count = cpRef.current.length;
      if (holdingRef.current || !canDeleteFrom(!!areaRef.current, count, indices.length)) return;
      record();
      const edit = removePoints(cpRef.current, segRef.current, indices);
      writePoints(edit.points);
      writeSegments(edit.segments);
      await Promise.all(edit.resolve.map((r) => resolveGaps(r.from, r.modes)));
    },
    [record, resolveGaps, writePoints, writeSegments],
  );

  /**
   * Flip one segment between routed and straight. This is the escape hatch for
   * a stretch the router refuses, and the retry for one where it failed. None while held.
   */
  const toggleSegment = useCallback(
    async (gap: number) => {
      if (holdingRef.current) return;
      const current: SnapMode = segRef.current[gap]?.snap ?? 'snapped';
      record();
      await resolveGaps(gap, [current === 'snapped' ? 'freehand' : 'snapped']);
    },
    [record, resolveGaps],
  );

  // The point bar's Delete, Put back and the follow offer. Called here so its Put
  // back timer keeps its place among the effects.
  const pointBar = usePointBar(
    drawRefs,
    { deletePoints, latest: history.latest, undo: history.undo },
    { controlPoints, nextUndo: history.nextUndo },
  );
  const { setFollowOffer, clear: clearPointBar } = pointBar;

  /** The drawing's line as it is now, without its last point when that is `drop`. */
  const lineNow = useCallback((drop?: LngLat) => {
    const last = cpRef.current[cpRef.current.length - 1];
    return joinSegments(drop && last === drop ? segRef.current.slice(0, -1) : segRef.current);
  }, []);

  /**
   * Whether new points go in ahead of a kept borrowed end (Extend's keep of
   * the end): the drawing ends on another line, so it is never a loop. Every
   * change to the join comes with new points, so a render asking this sees it.
   */
  const hasJoin = useCallback(
    () => joinRef.current !== null && cpRef.current.includes(joinRef.current),
    [],
  );

  const reset = useCallback(() => {
    writePoints([]);
    writeSegments([]);
    clearPointBar();
    setBorrow(null);
    setUploadId(null);
    setPicking(null);
    pickingRef.current = null;
    joinRef.current = null;
    clearHistory();
  }, [writePoints, writeSegments, clearPointBar, clearHistory]);

  /**
   * Every way a drawing begins: the last one cleared, snapping on, then what
   * it starts with (DrawingStart).
   */
  const begin = useCallback(
    ({
      area: nextArea = null,
      target: nextTarget = { routeId: null, directionId: null },
      points,
      segments: nextSegments,
      picking: nextPicking = null,
      moving: isMoving = false,
      uploadId: nextUploadId = null,
    }: DrawingStart) => {
      reset();
      setUploadId(nextUploadId);
      if (points) writePoints(points);
      if (nextSegments) writeSegments(nextSegments);
      setFreehandState(false);
      setMovingState(isMoving);
      setArea(nextArea);
      areaRef.current = nextArea;
      setTarget(nextTarget);
      if (nextPicking) {
        setPicking(nextPicking);
        pickingRef.current = nextPicking;
      }
      setDrawing(true);
    },
    [reset, writePoints, writeSegments],
  );

  /** Begin a new direction — of an existing route when routeId is given. */
  const start = useCallback(
    (routeId?: string | null) =>
      begin({
        target: { routeId: typeof routeId === 'string' ? routeId : null, directionId: null },
      }),
    [begin],
  );

  /**
   * Begin a new direction from points that are not the editor's clicks, such as an upload's
   * line (`uploadId`; of an existing route when routeId is given): they become the control points, and the
   * router is asked for every gap, the stand-ins showing meanwhile.
   */
  const startWithPoints = useCallback(
    (points: LngLat[], routeId: string | null = null, uploadId?: string) => {
      begin({ target: { routeId, directionId: null }, points, uploadId });
      if (points.length > 1)
        void resolveGaps(0, new Array<SnapMode>(points.length - 1).fill('snapped'));
    },
    [begin, resolveGaps],
  );

  /** Open a saved direction for editing: its row with its drawing (live.ts withDrawing). */
  const load = useCallback(
    (v: DirectionDrawing) =>
      begin({
        target: { routeId: v.routeId, directionId: v.id },
        points: v.controlPoints ?? [],
        segments: v.segments ?? [],
        moving: true,
      }),
    [begin],
  );

  /**
   * Begin a new route from a saved direction (Extend): the owner taps where
   * the new route leaves it, then keeps the part before or after that spot.
   */
  const startExtend = useCallback(
    (v: DirectionDrawing) => begin({ picking: { direction: v, spot: null } }),
    [begin],
  );

  // Extend's keep of one side of the picked spot, and a right-click's join.
  const { keep, joinGate, connect } = useLineBorrowing(drawRefs, {
    writePoints,
    writeSegments,
    resolveGaps,
    setBorrow,
    setPicking,
    record,
    clearHistory,
  });

  /** Begin tracing a hotspot outline. */
  const startArea = useCallback(
    (kind: HotspotKind) => begin({ area: { kind, hotspotId: null } }),
    [begin],
  );

  /**
   * The outline being traced is now this saved hotspot: a save wrote its row
   * and failed after it (its links). Held in the area, so the panel closed
   * and opened again, or the page reloaded from its draft, updates that row
   * rather than inserting the box a second time.
   */
  const adoptHotspot = useCallback((hotspotId: string) => {
    const a = areaRef.current;
    if (!a || a.hotspotId === hotspotId) return;
    const next = { ...a, hotspotId };
    setArea(next);
    areaRef.current = next;
  }, []);

  /** Open an outline for editing: a saved hotspot's, or (no id) a new one's first corners. */
  const loadArea = useCallback(
    (kind: HotspotKind, hotspotId: string | null, ring: LngLat[], uploadId?: string) =>
      begin({ area: { kind, hotspotId }, points: ring, segments: ringSegments(ring), uploadId }),
    [begin],
  );

  const cancel = useCallback(() => {
    clearDraft();
    setDrawing(false);
    reset();
    setTarget({ routeId: null, directionId: null });
    setArea(null);
    areaRef.current = null;
  }, [reset]);

  // ------------------------------------------------------------------ draft

  // Once per page: StrictMode runs effects twice in development, asking for every pending gap twice.
  const restoredRef = useRef(false);

  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const d = readDraft();
    if (!d) return;
    const restored = restoredState(d);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the draft is read from storage once per page, together with the router requests for its pending gaps below; lazy initial state would split the two and change useDraftSaving's first run
    setArea(restored.area);
    areaRef.current = restored.area;
    writePoints(restored.controlPoints);
    writeSegments(restored.segments);
    setTarget(restored.target);
    setBorrow(restored.borrow);
    setUploadId(restored.uploadId);
    joinRef.current = restored.join;
    setDrawing(true);

    // Gaps still waiting for the router when the page went away: their answers
    // went with it, so ask again, adjacent ones in one request.
    for (const [from, to] of restored.pendingRuns) {
      void resolveGaps(from, new Array<SnapMode>(to - from + 1).fill('snapped'));
    }
  }, [writePoints, writeSegments, resolveGaps]);

  useDraftSaving(
    { drawing, controlPoints, segments, target, area, borrow, uploadId },
    joinRef,
    isStandIn,
  );

  // ------------------------------------------------------ layers and events

  useDrawLayers(map);
  // One object for the drawing's life, so the map's handlers are never bound again mid-drag.
  const drawActions = useMemo(
    (): DrawActions => ({
      setPicking,
      addPoint,
      addSmoothPoint,
      reshape,
      insertPoint,
      deletePoint,
      toggleSegment,
      resolveGaps,
      writePoints,
      writeSegments,
      markStandIn,
      isStandIn,
      select,
      toggleSelect,
      selectAlso,
      snapshot: history.snapshot,
      record,
      hold: history.hold,
      showHandlesAt,
      setFollowOffer,
    }),
    [
      addPoint,
      addSmoothPoint,
      reshape,
      insertPoint,
      deletePoint,
      toggleSegment,
      resolveGaps,
      writePoints,
      writeSegments,
      markStandIn,
      isStandIn,
      select,
      toggleSelect,
      selectAlso,
      history.snapshot,
      record,
      history.hold,
      showHandlesAt,
      setFollowOffer,
    ],
  );
  useDrawEvents(map, drawing, drawRefs, drawActions);
  useGhostDot(map, drawing, segments, drawRefs);

  // -------------------------------------------------------------- rendering

  const line = useMemo(() => joinSegments(segments), [segments]);

  /** Control points where the route turns back on itself. Shown, never changed. */
  const uTurns = useMemo(
    () => (area ? [] : findUTurns(segments, isStandIn)),
    [segments, area, isStandIn],
  );

  /** A stand-in is still on the line: not road geometry yet, so not ready to save. */
  const unresolved = useMemo(
    () => segments.some((s) => !!s && isStandIn(s)),
    [segments, isStandIn],
  );

  useRestCursor(map, drawing, moving);
  useDrawRendering(map, {
    segments,
    controlPoints,
    area,
    uTurns,
    picking,
    selected,
    handlesAt,
    // In Move as in Draw a curve is shaped by its handles; Snap shows none.
    isFreehand: freehand || moving,
    pendingOut: pendingOutRef,
  });
  useDrawArrows(map, segments, area, isStandIn);
  useCursorLine(
    map,
    drawing,
    controlPoints,
    // Draw, not Move: the cursor line is offered.
    freehand && !moving,
    drawRefs,
  );
  useSnapPreview(
    map,
    drawing,
    controlPoints,
    // Draw or Move: no Snap preview.
    freehand || moving,
    drawRefs,
  );

  return {
    drawing,
    controlPoints,
    segments,
    line,
    snapping: gaps.snapping,
    /** True while a stand-in is still on the line (use-gap-resolver.ts). */
    unresolved,
    freehand,
    setFreehand,
    /** Move: clicks select and drag, never add a point (V). Snap | Draw leave it. */
    moving,
    setMoving,
    target,
    /** Non-null while tracing a hotspot; null while drawing a route. */
    area,
    /** Set once part of a saved direction has been taken over (Extend). */
    borrow,
    /** The upload it began from, kept over a reload: its save asks about it first. */
    uploadId,
    /** Set while choosing where a new route leaves a saved direction. */
    picking,
    startExtend,
    keep,
    joinGate,
    connect,
    lineNow,
    hasJoin,
    /** Control points where the route turns back on itself (see findUTurns). */
    uTurns,
    load,
    metres: useMemo(() => lineLength(line), [line]),
    start,
    startWithPoints,
    startArea,
    loadArea,
    adoptHotspot,
    cancel,
    /** Takes back the last edit, whatever it was (use-history.ts). */
    undo: history.undo,
    canUndo: history.canUndo,
    /** Puts back what the last Undo took, until another edit is made. */
    redo: history.redo,
    canRedo: history.canRedo,
    addPoint,
    insertPoint,
    deletePoint,
    toggleSegment,
    /** The points selected, ascending; their bar is point-bar.tsx. */
    selected,
    select,
    /** Hides the selected point's handles: Escape, with select(null) (use-draw-keys.ts). */
    hideHandles: useCallback(() => showHandlesAt(null), [showHandlesAt]),
    deleteSelected: pointBar.deleteSelected,
    /** Whether the last Delete can still be put back, and how many points it took. */
    canPutBack: pointBar.canPutBack,
    deletedCount: pointBar.deletedCount,
    putBack: pointBar.putBack,
    /** The lines a finger tap just added a point on, while that point is still the last. */
    followOffer: pointBar.followOffer,
    takeFollowOffer: pointBar.takeFollowOffer,
  };
}
