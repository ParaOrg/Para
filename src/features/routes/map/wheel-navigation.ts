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
 * as before. So it has to tell a mouse from a trackpad (wheelDevice).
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

/** What the mouse-or-trackpad test reads besides: the legacy `wheelDeltaY`, and when. */
export interface DeviceInput extends WheelInput {
  /** The old, non-standard `wheelDeltaY`: ±120 a notch on a mouse. Missing where a browser has none. */
  wheelDeltaY?: number;
  timeStamp: number;
}

/** Pixels on the screen, across and down. */
export interface PanPixels {
  x: number;
  y: number;
}

/** What scrolled: a mouse's wheel, in notches, or a trackpad's fingers, in pixels. */
export type WheelDevice = 'mouse' | 'trackpad';

/** The last wheel heard, for the next to be read with: a trackpad stays one to the end of its run. */
export interface LastWheel {
  device: WheelDevice;
  timeStamp: number;
}

/** A line of scroll, in pixels, as browsers count one. */
const LINE_PX = 16;

/** A Mac mouse's notch in Chrome, in pixels: never a trackpad's (MapLibre's scroll zoom reads it so). */
const MAC_NOTCH_PX = 4.000244140625;

/** A mouse's notch in `wheelDeltaY`, in every browser that has it. */
const NOTCH_WHEEL_DELTA = 120;

/** A whole step this long or longer, straight up or down, is a mouse's notch: a trackpad's starts smaller. */
const NOTCH_MIN_PX = 50;

/** Wheels closer than this are one run, a swipe and its momentum: what began as a trackpad stays one. */
const RUN_GAP_MS = 300;

/**
 * Chrome turns a pinch's spread into Ctrl+wheel deltaY as −100 × ln(scale): this undoes it, so
 * the map grows as the fingers spread. In zoom levels per pixel of deltaY.
 */
const PINCH_ZOOM_PER_PX = 1 / (100 * Math.LN2);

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

/**
 * Whether a wheel came from a mouse or a trackpad. The web says neither, so this reads the signs,
 * strongest first:
 *
 * 1. Within a trackpad's run (wheels under RUN_GAP_MS apart, its momentum too): a trackpad still.
 * 2. Lines or pages (`deltaMode` not 0): a mouse. Firefox counts a mouse's wheel in lines.
 * 3. A multiple of 4.000244140625 px: a mouse on a Mac, in Chrome.
 * 4. Any sideways delta: a trackpad. A mouse's wheel scrolls one way (Shift+wheel and a tilt
 *    wheel are read as a trackpad and pan sideways, which is what they ask anyway).
 * 5. `wheelDeltaY` of −3 × deltaY: a trackpad on a Mac (Chrome, Safari). Otherwise a multiple
 *    of 120: a mouse's notch, whatever the browser's zoom made of deltaY.
 * 6. A fractional deltaY: a trackpad.
 * 7. A whole step of NOTCH_MIN_PX or more: a mouse. Smaller: a trackpad.
 *
 * Known limits: a trackpad flick whose first wheel is a whole 50 px or more with no wheelDeltaY
 * to say otherwise (Firefox), or exactly 100 px on Windows, reads as a mouse and zooms a step; a
 * mouse that scrolls in fine pixel steps (some smooth-scrolling drivers) reads as a trackpad and
 * pans. Each holds for that run only: the next gesture is read afresh.
 */
export function wheelDevice(input: DeviceInput, last: LastWheel | null): WheelDevice {
  if (last?.device === 'trackpad' && input.timeStamp - last.timeStamp < RUN_GAP_MS) {
    return 'trackpad';
  }
  // deltaMode before deltaY: Firefox gives a mouse's wheel in pixels once deltaY is read first.
  if (input.deltaMode !== 0) return 'mouse';
  const { deltaX, deltaY, wheelDeltaY } = input;
  if (deltaY !== 0 && deltaY % MAC_NOTCH_PX === 0) return 'mouse';
  if (deltaX !== 0) return 'trackpad';
  if (wheelDeltaY !== undefined && wheelDeltaY !== 0) {
    if (Math.abs(wheelDeltaY + 3 * deltaY) < 1) return 'trackpad';
    if (wheelDeltaY % NOTCH_WHEEL_DELTA === 0) return 'mouse';
  }
  if (!Number.isInteger(deltaY)) return 'trackpad';
  return Math.abs(deltaY) >= NOTCH_MIN_PX ? 'mouse' : 'trackpad';
}

/** How far a trackpad's pinch (or its swipe with Ctrl/⌘) zooms, in zoom levels: in for a spread. */
export function pinchZoom(input: WheelInput, pagePx: number): number {
  const { y } = wheelPan({ ...input, deltaX: 0, shiftKey: false }, pagePx);
  return -y * PINCH_ZOOM_PER_PX;
}
