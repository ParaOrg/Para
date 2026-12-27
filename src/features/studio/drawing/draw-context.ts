import type { MapLibreMap } from 'maplibre-gl';
import type { RefObject } from 'react';

import type { LngLat, Segment, SnapMode } from '@/shared/utils/geo';

import type { ModesAround } from './draw-gestures';
import type { AreaTarget, Borrow, FollowOffer, PendingOut, Picking } from './drawing-types';
import type { Snapshot } from './history';
import type { StationEntryPoints } from './station-entry-points';
import type { ReadHotspots } from './tap-point';

/**
 * After a touch the browser sends a click of its own. One arriving this soon
 * after a touch the drawing has already answered is that touch's echo, not a
 * second press. (Android's contextmenu on a long-press MapLibre drops itself:
 * after a touch it ignores contextmenu until a real mouse button goes down.)
 */
export const ECHO_MS = 700;

/** A drag let go near its press ends in a click: one this soon is the drag's, adding nothing. */
export const CLICK_AFTER_MS = 50;

/** A mouse press that moves this far is a drag (the pen's, a bend's): MapLibre's click tolerance. */
export const DRAG_PX = 3;

/** A feature of the drawing's layers, carrying its point's or its gap's index. */
export interface IndexedFeature {
  properties?: { index?: number };
}

/** The drawing as the pointer reads it, through refs every mutator keeps current. */
export interface DrawRefs {
  points: RefObject<LngLat[]>;
  segments: RefObject<Segment[]>;
  area: RefObject<AreaTarget | null>;
  picking: RefObject<Picking | null>;
  join: RefObject<LngLat | null>;
  borrow: RefObject<Borrow | null>;
  follow: RefObject<((directionIds: string[], at: LngLat, offered?: LngLat) => void) | undefined>;
  /** The saved hotspots: a point a snapped stretch meets in a box goes to its centre. */
  hotspots: RefObject<ReadHotspots | undefined>;
  /** The points selected, by index, ascending: one by a click or a tap, more by Shift or Ctrl/⌘. */
  selected: RefObject<number[]>;
  /**
   * Draw (freehand) or Snap: whether a drag on empty map shapes a curve (draw-pen.ts), and whether
   * a tap at the line's end inside a hotspot's box goes to its centre, as does a line's only point
   * dropped there (tap-point.ts).
   */
  freehand: RefObject<boolean>;
  /** Move: clicks select and drag points, handles and the line, and never add a point. */
  moving: RefObject<boolean>;
  /** The handle the last point, placed smooth, sends the stretch still to come (curves.ts, outHandle). */
  pendingOut: RefObject<PendingOut | null>;
  /** The station whose box is open, with its entry points; null for any other drawing. */
  station: RefObject<StationEntryPoints | null>;
  /** The entry point selected, by its id: then no point is. */
  entryPoint: RefObject<string | null>;
  /** Whether a press holds the drawing (grab): Undo and Redo wait until it lets go. */
  holding: RefObject<boolean>;
  /** Whether the line runs the other way round from how it began (use-line-turns.ts, reverse). */
  turned: RefObject<boolean>;
}

/** What the pointer does to the drawing. */
export interface DrawActions {
  setPicking: (p: Picking) => void;
  addPoint: (point: LngLat) => Promise<void>;
  /** A curve's handles reshaped (draw-handle-drag.ts): the stretches as they now bend. */
  reshape: (next: readonly Segment[]) => void;
  /** A smooth point, its handles mirrored, `out` toward the next stretch (draw-pen.ts). */
  addSmoothPoint: (point: LngLat, out: LngLat) => Promise<void>;
  insertPoint: (gap: number, point: LngLat) => Promise<void>;
  deletePoint: (idx: number) => Promise<void>;
  toggleSegment: (gap: number) => Promise<void>;
  resolveGaps: (first: number, modes: SnapMode[]) => Promise<void>;
  writePoints: (pts: LngLat[]) => void;
  writeSegments: (next: Segment[]) => void;
  markStandIn: (s: Segment) => void;
  isStandIn: (s: Segment) => boolean;
  /** Point `i` selected alone, or none (null). */
  select: (i: number | null) => void;
  /** Point `i` added to the selection, or taken out (Shift+click or Ctrl/⌘+click). */
  toggleSelect: (i: number) => void;
  /** Point `i` held by a finger: selected, and the taps after it add more. */
  holdSelect: (i: number) => void;
  /** Point `i` tapped by a finger: selected alone, or, after a hold, added or taken out. */
  tapSelect: (i: number) => void;
  /** Points added to the selection (a Shift or Ctrl/⌘+drag box, draw-select-box.ts). */
  selectAlso: (indices: readonly number[]) => void;
  /** The drawing as it is now, for a drag to record once it has moved (use-history.ts). */
  snapshot: () => Snapshot;
  /** A press holds the drawing, or has let it go (grab, letGo). */
  hold: (isHolding: boolean) => void;
  /** An edit about to be made: the drawing as it is now, or `before`, is what Undo puts back. */
  record: (before?: Snapshot) => Snapshot;
  /** Shows point `i`'s handles alone, or none (null). */
  showHandlesAt: (i: number | null) => void;
  setFollowOffer: (o: FollowOffer | null) => void;
}

/**
 * What every gesture's handlers share, built once per drawing by useDrawEvents, and the state the
 * gestures pass between them, read and written live.
 */
export interface DrawContext {
  map: MapLibreMap;
  canvas: HTMLCanvasElement;
  refs: DrawRefs;
  actions: DrawActions;
  /** Space held: a press on the map pans, as in a pen tool, rather than shaping a curve (draw-pen.ts). */
  pan: { isSpaceHeld: boolean };
  /**
   * The point being dragged, by mouse or finger, whether it has moved, its stretches' modes, and
   * the drawing before it moved: what the drag's Undo puts back.
   */
  drag: { idx: number | null; moved: boolean; modes: ModesAround; before: Snapshot | null };
  /**
   * Until when a click is the echo of a touch already answered, and when the
   * last touch ended: a click soon after that came from a finger.
   */
  echo: { until: number; lastTouchEnd: number };
}

/** The cursor at rest over empty map: an arrow in Move, where a click adds nothing; else a crosshair. */
export const restCursor = (ctx: DrawContext): string =>
  ctx.refs.moving.current ? 'default' : 'crosshair';

/**
 * A press takes hold of the drawing (a point, a handle, a bend, the pen, the box): the map stays
 * still under it, and Undo and Redo wait (use-history.ts), so that no step changes the drawing
 * under a gesture that holds its indices.
 */
export const grab = (ctx: DrawContext): void => {
  ctx.map.dragPan.disable();
  ctx.actions.hold(true);
};

/** The press lets go: the map pans again, and Undo and Redo are back. */
export const letGo = (ctx: DrawContext): void => {
  ctx.map.dragPan.enable();
  ctx.actions.hold(false);
};

/** Whether a click now is the echo of a touch already answered. */
export const isEcho = (ctx: DrawContext): boolean => performance.now() < ctx.echo.until;

/** Whether a click now came from a finger: soon after the last touch ended. */
export const fromFinger = (ctx: DrawContext): boolean =>
  performance.now() - ctx.echo.lastTouchEnd < ECHO_MS;
