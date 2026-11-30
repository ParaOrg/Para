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
import { useDrawLayers } from './draw-layers';
import { addBeforeJoin, canDeleteFrom, insertInGap, removeAt, ringSegments } from './drawing-edits';
import type {
  AreaTarget,
  Borrow,
  DrawingStart,
  HotspotKind,
  Picking,
  RedoStep,
  Target,
} from './drawing-types';
import type { ReadHotspots } from './tap-point';
import { useCursorLine } from './use-cursor-line';
import { useDrawEvents } from './use-draw-events';
import { useDrawRendering } from './use-draw-rendering';
import { useGapResolver } from './use-gap-resolver';
import { useLineBorrowing } from './use-line-borrowing';
import { usePointBar } from './use-point-bar';
import { useSnapPreview } from './use-snap-preview';
import { findUTurns } from './uturns';

/**
 * The drawing tool: a route's control points and the road between them, or a
 * hotspot's outline, from the first click to the save. This file keeps the
 * state, the refs the map's handlers read, the edits as thin callers and the
 * modes, and wires the rest together. Its types are drawing-types.ts and the
 * array arithmetic behind the edits drawing-edits.ts; the finger's Delete,
 * Put back and follow offer are use-point-bar.ts, Extend's keep and the
 * right-click's join use-line-borrowing.ts; what it paints is the draw-*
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
    /** The saved hotspots, read at each tap: in Snap one in a box adds its point at the centre. */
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
  const [target, setTarget] = useState<Target>({
    routeId: null,
    directionId: null,
  });
  /** Non-null while tracing a hotspot rather than a route. */
  const [area, setArea] = useState<AreaTarget | null>(null);
  /** Non-null once part of a saved direction has been taken over (Extend). */
  const [borrow, setBorrow] = useState<Borrow | null>(null);
  /** Non-null while choosing where a new route leaves a saved direction. */
  const [picking, setPicking] = useState<Picking | null>(null);
  /** The point a finger tapped or a mouse clicked, its bar of actions open (point-bar.tsx). */
  const [selected, setSelected] = useState<number | null>(null);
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
  const pendingOutRef = useRef<{ point: LngLat; out: LngLat } | null>(null);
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
  const selectedRef = useRef<number | null>(null);
  /**
   * The first and last points a right-click added by joining a saved line.
   * While the last is still the drawing's last, Undo takes the whole join
   * back in one step rather than one borrowed point at a time.
   */
  const connectedRef = useRef<{ spot: LngLat; end: LngLat } | null>(null);
  /**
   * What each Undo took off the end, newest last, with the drawing it left.
   * Redo puts a step back only while the drawing is still exactly that one:
   * any other edit writes new arrays, so the steps lapse without being cleared.
   */
  const [redoSteps, setRedoSteps] = useState<RedoStep[]>([]);

  // The segments and the router's answers for them.
  const gaps = useGapResolver(
    useMemo(() => ({ points: cpRef, segments: segRef, area: areaRef }), []),
    setSegments,
  );
  const { writeSegments, resolveGaps, isStandIn, markStandIn } = gaps;

  const showHandlesAt = useCallback((i: number | null) => setHandlesAt(i), []);

  /** Snap (false) or Draw (true) for the stretches to come; either leaves Move. */
  const setFreehand = useCallback((isStraight: boolean) => {
    setFreehandState(isStraight);
    setMovingState(false);
  }, []);

  /** Move, where clicks select and drag but never add a point; or back to Snap | Draw. */
  const setMoving = useCallback((isMoving: boolean) => setMovingState(isMoving), []);

  const select = useCallback((i: number | null) => {
    selectedRef.current = i;
    setSelected(i);
  }, []);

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

  const addPoint = useCallback(
    async (point: LngLat) => {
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
    [resolveGaps, writePoints, writeSegments],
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
    [addPoint, writePoints, writeSegments, showHandlesAt],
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
      const edit = insertInGap(cpRef.current, segRef.current, gap, point);
      writePoints(edit.points);
      writeSegments(edit.segments);
      if (edit.resolve) await resolveGaps(edit.resolve.from, edit.resolve.modes);
    },
    [resolveGaps, writePoints, writeSegments],
  );

  /** Remove a control point, healing the two segments around it into one; a hotspot keeps 3. */
  const deletePoint = useCallback(
    async (idx: number) => {
      if (!canDeleteFrom(!!areaRef.current, cpRef.current.length)) return;
      const edit = removeAt(cpRef.current, segRef.current, idx);
      writePoints(edit.points);
      writeSegments(edit.segments);
      if (edit.resolve) await resolveGaps(edit.resolve.from, edit.resolve.modes);
    },
    [resolveGaps, writePoints, writeSegments],
  );

  /**
   * Flip one segment between routed and straight. This is the escape hatch for
   * a stretch the router refuses, and the retry for one where it failed.
   */
  const toggleSegment = useCallback(
    async (gap: number) => {
      const current: SnapMode = segRef.current[gap]?.snap ?? 'snapped';
      await resolveGaps(gap, [current === 'snapped' ? 'freehand' : 'snapped']);
    },
    [resolveGaps],
  );

  const undo = useCallback(() => {
    // Straight after a join, Undo takes the whole join back.
    const joined = connectedRef.current;
    const pts = cpRef.current;
    if (joined && pts[pts.length - 1] === joined.end) {
      const at = pts.indexOf(joined.spot);
      if (at > 0) {
        connectedRef.current = null;
        writePoints(pts.slice(0, at));
        writeSegments(segRef.current.slice(0, at - 1));
        setBorrow(null);
        return;
      }
    }
    const join = joinRef.current ? cpRef.current.indexOf(joinRef.current) : -1;
    // Before a borrowed end, the last point drawn is the one just ahead of the
    // join. With none drawn yet there is nothing of the owner's to take back.
    if (join !== -1) {
      if (join > 0) void deletePoint(join - 1);
      return;
    }
    const before = { points: cpRef.current, segments: segRef.current };
    if (before.points.length === 0) return;
    writePoints(before.points.slice(0, -1));
    writeSegments(before.segments.slice(0, -1));
    // A stretch still waiting for the router loses its answer here, so it can't come back.
    const taken = before.segments.at(-1);
    if (taken && isStandIn(taken)) return;
    setRedoSteps((steps) => [
      ...steps,
      { ...before, pointsAfter: cpRef.current, segmentsAfter: segRef.current },
    ]);
  }, [deletePoint, writePoints, writeSegments, isStandIn]);

  const redoStep = redoSteps.at(-1);
  const canRedo =
    redoStep !== undefined &&
    redoStep.pointsAfter === controlPoints &&
    redoStep.segmentsAfter === segments;

  const redo = useCallback(() => {
    if (!canRedo) return;
    setRedoSteps(redoSteps.slice(0, -1));
    writePoints(redoStep.points);
    writeSegments(redoStep.segments);
  }, [canRedo, redoStep, redoSteps, writePoints, writeSegments]);

  // The finger's Delete, Put back and the follow offer. Called here so its Put
  // back timer keeps its place among the effects.
  const pointBar = usePointBar(
    useMemo(
      () => ({
        points: cpRef,
        segments: segRef,
        join: joinRef,
        connected: connectedRef,
        selected: selectedRef,
        follow: followRef,
      }),
      [],
    ),
    { deletePoint, writePoints, writeSegments, resolveGaps, isStandIn },
    controlPoints,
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
    setPicking(null);
    pickingRef.current = null;
    joinRef.current = null;
    connectedRef.current = null;
  }, [writePoints, writeSegments, clearPointBar]);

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
    }: DrawingStart) => {
      reset();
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
   * line (of an existing route when routeId is given): they become the control points, and the
   * router is asked for every gap, the stand-ins showing meanwhile.
   */
  const startWithPoints = useCallback(
    (points: LngLat[], routeId: string | null = null) => {
      start(routeId);
      writePoints(points);
      if (points.length > 1)
        void resolveGaps(0, new Array<SnapMode>(points.length - 1).fill('snapped'));
    },
    [start, writePoints, resolveGaps],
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
  const { keep, joinGate, connect } = useLineBorrowing(
    useMemo(
      () => ({
        points: cpRef,
        segments: segRef,
        area: areaRef,
        picking: pickingRef,
        join: joinRef,
        borrow: borrowRef,
        connected: connectedRef,
        freehand: freehandRef,
      }),
      [],
    ),
    { writePoints, writeSegments, resolveGaps, setBorrow, setPicking },
  );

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
    (kind: HotspotKind, hotspotId: string | null, ring: LngLat[]) =>
      begin({ area: { kind, hotspotId }, points: ring, segments: ringSegments(ring) }),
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
    joinRef.current = restored.join;
    setDrawing(true);

    // Gaps still waiting for the router when the page went away: their answers
    // went with it, so ask again, adjacent ones in one request.
    for (const [from, to] of restored.pendingRuns) {
      void resolveGaps(from, new Array<SnapMode>(to - from + 1).fill('snapped'));
    }
  }, [writePoints, writeSegments, resolveGaps]);

  useDraftSaving({ drawing, controlPoints, segments, target, area, borrow }, joinRef, isStandIn);

  // ------------------------------------------------------ layers and events

  useDrawLayers(map);
  useDrawEvents(
    map,
    drawing,
    useMemo(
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
      }),
      [],
    ),
    {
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
      showHandlesAt,
      setFollowOffer,
    },
  );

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

  // Move's arrow, or the crosshair a click adds a point under, as the tool
  // changes: only the cursor at rest, never one a hover or a drag set
  // (use-draw-events.ts owns the cursor, and clears it when drawing ends).
  useEffect(() => {
    const canvas = map?.getCanvas();
    if (!canvas || !drawing) return;
    if (canvas.style.cursor === 'crosshair' || canvas.style.cursor === 'default')
      canvas.style.cursor = moving ? 'default' : 'crosshair';
  }, [map, drawing, moving]);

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
    useMemo(
      () => ({
        points: cpRef,
        segments: segRef,
        freehand: freehandRef,
        moving: movingRef,
        area: areaRef,
        picking: pickingRef,
        join: joinRef,
        pendingOut: pendingOutRef,
      }),
      [],
    ),
  );
  useSnapPreview(
    map,
    drawing,
    controlPoints,
    // Draw or Move: no Snap preview.
    freehand || moving,
    useMemo(
      () => ({
        points: cpRef,
        freehand: freehandRef,
        moving: movingRef,
        area: areaRef,
        picking: pickingRef,
        join: joinRef,
      }),
      [],
    ),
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
    undo,
    /** Puts back what the last Undo took, while nothing else has changed since. */
    redo,
    canRedo,
    addPoint,
    insertPoint,
    deletePoint,
    toggleSegment,
    /** The point a finger tapped or a mouse clicked, or null; its bar is point-bar.tsx. */
    selected,
    select,
    /** Hides the selected point's handles: Escape, with select(null) (use-draw-keys.ts). */
    hideHandles: useCallback(() => showHandlesAt(null), [showHandlesAt]),
    deleteSelected: pointBar.deleteSelected,
    /** Whether the last Delete can still be put back. */
    canPutBack: pointBar.canPutBack,
    putBack: pointBar.putBack,
    /** The lines a finger tap just added a point on, while that point is still the last. */
    followOffer: pointBar.followOffer,
    takeFollowOffer: pointBar.takeFollowOffer,
  };
}
