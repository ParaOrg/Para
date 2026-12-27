import type { BorrowPart } from '@/features/routes/model/direction-row-schema';
import type { DirectionDrawing } from '@/features/routes/model/routes';
import type { LngLat, Segment } from '@/shared/utils/geo';

import type { LineSpot } from './borrow';
import type { StationEntryPoints } from './station-entry-points';

/**
 * The drawing's shared types: what a save writes to, which hotspot an outline
 * becomes, and the three states a route drawing passes through while it
 * borrows from a saved line. A leaf on purpose, with no React and no hook, so
 * any module of the drawing can import these without a cycle through
 * useDrawing. `Drawing`, the hook's return type, stays in use-drawing.ts.
 */

/** What a save will write to: an existing direction, a new direction on an existing route, or (both null) a new route. */
export interface Target {
  routeId: string | null;
  directionId: string | null;
}

/** Which kind of hotspot an area trace will become. */
export type HotspotKind = 'terminal' | 'hintuan';

/**
 * Set while tracing a hotspot instead of a route. The same click / drag /
 * insert / delete / undo machinery runs; the differences are that every edge
 * is a straight line (no router), the ring closes itself, and a fill is drawn.
 * `hotspotId` is the saved hotspot being edited, or null for a new one.
 */
export interface AreaTarget {
  kind: HotspotKind;
  hotspotId: string | null;
}

/**
 * Set once a drawing has taken over part of a saved direction (Extend): which
 * one, and which part. What the save records, so a later change to the parent
 * can offer to follow into this line.
 */
export interface Borrow {
  directionId: string;
  part: BorrowPart;
}

/**
 * Set while choosing where a new route leaves a saved direction, before any
 * of it is taken: the direction, and the spot tapped on it so far.
 */
export interface Picking {
  direction: DirectionDrawing;
  spot: LineSpot | null;
  /** The part whose Keep button is pointed at: shown apart from the rest of the line. */
  shownPart?: BorrowPart | null;
}

/** The upload a drawing began from, whose contributor may yet withdraw their consent. */
export interface DrawnUpload {
  id: string;
  /** Not from an upload was said: its use is not recorded, though each save still asks about it. */
  isDenied: boolean;
}

/**
 * How a drawing begins (useDrawing's `begin`): what it will save to — a
 * hotspot's outline (`area`) or a route's direction (`target`, a new route
 * when left out) — the points it opens with, if any, and Extend's spot to
 * pick (`picking`).
 */
export interface DrawingStart {
  area?: AreaTarget | null;
  target?: Target;
  points?: LngLat[];
  segments?: Segment[];
  picking?: Picking | null;
  /** Begin in Move, where clicks select and drag but add nothing: a saved line opened to edit. */
  moving?: boolean;
  /** Begin in Draw, straight from point to point, instead of Snap. */
  isStraight?: boolean;
  /** The upload the drawing begins from. */
  uploadId?: string | null;
  /** The entry points of the station whose box it is. */
  station?: StationEntryPoints | null;
}

/** The handle the last point, placed smooth, sends the stretch to come (curves.ts, outHandle). */
export interface PendingOut {
  point: LngLat;
  out: LngLat;
}

/** See `followOffer` in useDrawing. */
export interface FollowOffer {
  ids: string[];
  at: LngLat;
  point: LngLat;
}
