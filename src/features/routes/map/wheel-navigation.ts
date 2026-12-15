/*
 * What a wheel event asks of a map, for both maps' wheels.
 *
 * The studio's (features/studio/maps/use-wheel-navigation.ts) reads it as Figma's canvas: with
 * no key the wheel pans up and down, with Shift left and right, a trackpad's sideways scroll pans
 * sideways, and Ctrl/⌘ (or a pinch, which arrives as a wheel with Ctrl held) zooms, by MapLibre's
 * own scroll zoom.
 *
 * The public map's (trackpad-wheel.ts) reads it as Apple Maps: a trackpad's two-finger swipe
 * pans, its pinch zooms about the pointer, and a mouse's wheel zooms, by MapLibre's scroll zoom
 * as before. Telling a mouse from a trackpad is the public map's alone (wheel-device.ts).
 *
 * Neither glides: each wheel moves the map by its own deltas in the frame it comes, so the map
 * stops when the fingers stop. The trackpad's own momentum is the only glide there is.
 *
 * Pure, so tests/unit/wheel-navigation-test.mjs can hold it.
 */

/** The parts of a wheel event the maps read. */
export interface WheelInput {
  deltaX: number;
  deltaY: number;
  /** 0 pixels, 1 lines, 2 pages: WheelEvent.deltaMode. */
  deltaMode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

/** Pixels on the screen, across and down. */
export interface PanPixels {
  x: number;
  y: number;
}

/** A line of scroll, in pixels, as browsers count one. */
const LINE_PX = 16;

/** Whether a wheel is a zoom: Ctrl/⌘ held, or a pinch, which arrives with Ctrl. */
export function isZoomWheel(input: WheelInput): boolean {
  return input.ctrlKey || input.metaKey;
}

/** How far a wheel pans the map, in pixels; `pagePx` is the map's height, a page of scroll. */
export function wheelPan(input: WheelInput, pagePx: number): PanPixels {
  const unit = input.deltaMode === 1 ? LINE_PX : input.deltaMode === 2 ? pagePx : 1;
  const x = input.deltaX * unit;
  const y = input.deltaY * unit;
  // Shift turns a mouse's up-and-down wheel sideways; some browsers already have.
  if (input.shiftKey) return { x: x !== 0 ? x : y, y: 0 };
  return { x, y };
}
