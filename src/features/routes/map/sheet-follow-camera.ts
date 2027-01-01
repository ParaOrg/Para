import type { LngLat } from '@/shared/utils/geo';

import { FIT_MARGIN_PX, FIT_ROOM_MIN_PX } from './sheet-room';

/*
 * The arithmetic of the map following a sheet (sheet-follow.ts): no map, no page. Heights are px
 * of the map the sheet covers, up from its foot.
 */

/** How long the camera takes to catch up, where it did not start on its subject. */
export const CATCH_UP_MS = 250;

/** The camera as a sheet has it: the sheet it stands clear of, its subject, and how close. */
export interface SheetCamera {
  /** The height the subject is centred above. */
  above: number;
  /** MapLibre's bottom padding. */
  padding: number;
  center: LngLat;
  zoom: number;
  bearing: number;
  pitch: number;
}

/** How much of a catch-up is left `ms` in: 1 as it starts, 0 from CATCH_UP_MS, slowing to it. */
export function leftToCatchUp(ms: number): number {
  const left = 1 - Math.min(1, Math.max(0, ms / CATCH_UP_MS));
  return left * left;
}

/** `from` taken away from `to`, a part at a time. */
export function cameraGap(from: SheetCamera, to: SheetCamera): SheetCamera {
  return {
    above: from.above - to.above,
    padding: from.padding - to.padding,
    center: [from.center[0] - to.center[0], from.center[1] - to.center[1]],
    zoom: from.zoom - to.zoom,
    // The short way round.
    bearing: ((((from.bearing - to.bearing) % 360) + 540) % 360) - 180,
    pitch: from.pitch - to.pitch,
  };
}

/** `camera` with `left` of the gap it started with still to close. Never a padding below zero. */
export function withGap(camera: SheetCamera, gap: SheetCamera, left: number): SheetCamera {
  return {
    above: Math.max(0, camera.above + gap.above * left),
    padding: Math.max(0, camera.padding + gap.padding * left),
    center: [camera.center[0] + gap.center[0] * left, camera.center[1] + gap.center[1] * left],
    zoom: camera.zoom + gap.zoom * left,
    bearing: camera.bearing + gap.bearing * left,
    pitch: camera.pitch + gap.pitch * left,
  };
}

/** The middle of the map in sight, in px down a map `mapPx` tall, under `above` px of sheet. */
export const middleInSight = (mapPx: number, above: number): number =>
  Math.max(0, mapPx - above) / 2;

/**
 * The height of sheet the map goes back to as a card closes at `from` and what is under it covers
 * `covered`: the one it opened at, `openedAt`, so the map is as the card found it, or as near to
 * that as the two heights come.
 */
export const givenBack = (openedAt: number, from: number, covered: number): number =>
  Math.max(Math.min(from, covered), Math.min(Math.max(from, covered), openedAt));

/** The least map above the sheet a trip is fitted whole into: FIT_ROOM_MIN_PX and its margins. */
const TRIP_ROOM_PX = FIT_ROOM_MIN_PX + 2 * FIT_MARGIN_PX;
/**
 * The highest sheet, as a share of the map, a trip is fitted afresh above. Past it the trip only
 * slides: smaller still, a long one would need more map below the strip than the page's map has.
 */
const TRIP_FITTED_SHARE = 0.7;

/** The sheet a trip is framed above, pressed for with it at `above`: 0 where too little map is left. */
export const framedAbove = (mapPx: number, above: number): number =>
  mapPx - above >= TRIP_ROOM_PX ? above : 0;

/**
 * What a trip taken in whole gives up of the map's height as the sheet stands at `above`: the
 * sheet, and the margins a fit keeps. Past TRIP_FITTED_SHARE, or past where it was framed (`framed`)
 * if that was higher, it stays the size it was there.
 */
export function heightOutOfFit(mapPx: number, above: number, framed: number): number {
  const sheet = Math.min(above, Math.max(framed, mapPx * TRIP_FITTED_SHARE));
  const margin = Math.max(0, Math.min(FIT_MARGIN_PX, (mapPx - sheet - FIT_ROOM_MIN_PX) / 2));
  return sheet + 2 * margin;
}
