import { wheelPan, type WheelInput } from './wheel-navigation';

/*
 * Whether a wheel came from a mouse or a trackpad, and how far a pinch zooms: the public map's
 * wheel (trackpad-wheel.ts) pans for a trackpad and leaves a mouse to MapLibre's zoom. Its own
 * file, so the page that never tells them apart (the studio) does not carry it. Pure, so
 * tests/unit/wheel-navigation-test.mjs can hold it.
 *
 * What Chrome sends (its wheel_event.cc, blink_event_util.cc, web_input_event_builders_win.cc,
 * direct_manipulation_event_handler_win.cc and touchpad_pinch_event_queue.cc), as r, the ratio
 * −wheelDeltaY / deltaY:
 * - a Windows mouse's notch: deltaY 100 at any display scaling, wheelDeltaY −120: r = 1.2. At a
 *   browser zoom z both are divided by z, wheelDeltaY then cut to a whole number (110%: 90.909
 *   and −109), so r stays a little under 1.2. Windows' lines a notch scale deltaY alone: at
 *   four, 133.333 and −120, r = 0.9;
 * - a Windows precision touchpad: whole deltas, wheelDeltaY = −deltaY exactly: r = 1;
 * - a Mac trackpad: wheelDeltaY = −3 × deltaY: r = 3;
 * - a pinch: Ctrl held, deltaY = −100 × ln(scale), wheelDeltaY ±120: r far over 4, deltaY small.
 */

/** What the mouse-or-trackpad test reads besides: the legacy `wheelDeltaY`, and when. */
export interface DeviceInput extends WheelInput {
  /** The old, non-standard `wheelDeltaY`: −120 a mouse's notch. Missing where a browser has none. */
  wheelDeltaY?: number;
  timeStamp: number;
}

/** What scrolled: a mouse's wheel, in notches, or a trackpad's fingers, in pixels. */
export type WheelDevice = 'mouse' | 'trackpad';

/** The last wheel heard, for the next to be read with: a run of wheels is one device. */
export interface LastWheel {
  device: WheelDevice;
  timeStamp: number;
}

/** A Mac mouse's notch in Chrome, in pixels: never a trackpad's (MapLibre's scroll zoom reads it so). */
const MAC_NOTCH_PX = 4.000244140625;

/** The least `wheelDeltaY` the ratio is read from: below it, its cut to a whole number blurs r. */
const RATIO_MIN_WHEEL_DELTA = 20;

/** r of a mouse's notch: 120 / 100. */
const MOUSE_RATIO = 1.2;

/** r of a Windows precision touchpad and of a Mac trackpad. */
const TOUCHPAD_RATIO = 1;
const MAC_TRACKPAD_RATIO = 3;

/** How near r must be to a trackpad's, as a share of it: a notch's is 1.2, or 0.9 at four lines. */
const RATIO_NEAR = 0.05;

/** Over this r, a wheel with Ctrl held is a pinch: no mouse comes near. */
const PINCH_RATIO = 4;

/** A whole step this long or longer, straight up or down, is a mouse's notch: a trackpad's starts smaller. */
const NOTCH_MIN_PX = 50;

/** Wheels closer than this are one run, a swipe and its momentum: one device to its end. */
const RUN_GAP_MS = 300;

/**
 * Chrome turns a pinch's spread into Ctrl+wheel deltaY as −100 × ln(scale): this undoes it, so
 * the map grows as the fingers spread. In zoom levels per pixel of deltaY.
 */
const PINCH_ZOOM_PER_PX = 1 / (100 * Math.LN2);

const isNear = (ratio: number, to: number) => Math.abs(ratio - to) < RATIO_NEAR * to;

/**
 * Whether a wheel came from a mouse or a trackpad (a pinch is a trackpad's). The web says
 * neither, so this reads the signs, strongest first:
 *
 * 1. Lines or pages (`deltaMode` not 0): a mouse. Firefox counts a mouse's wheel in lines.
 * 2. A multiple of 4.000244140625 px: a mouse on a Mac, in Chrome.
 * 3. Where r can be read (wheelDeltaY of 20 or more): with Ctrl held and r over 4, or a deltaY
 *    under 50 not a mouse's r, a pinch; r near 1 or 3, a trackpad; any other r, a mouse.
 * 4. Within a run (wheels under RUN_GAP_MS apart): what the run is. A trackpad's momentum and a
 *    smooth-scrolling mouse's last small steps have too small a wheelDeltaY to be read.
 * 5. Any sideways delta: a trackpad. A mouse's wheel scrolls one way (Shift+wheel and a tilt
 *    wheel are read as a trackpad and pan sideways, which is what they ask anyway).
 * 6. A fractional deltaY: a trackpad. A whole step of NOTCH_MIN_PX or more: a mouse; smaller, a
 *    trackpad.
 *
 * Known limits: with no wheelDeltaY (Firefox, whose Windows wheels need a test on a device), a
 * trackpad flick that starts with a whole 50 px or more reads as a mouse and zooms a step. A
 * mouse that scrolls in steps under 20 of wheelDeltaY from the start reads as a trackpad and pans.
 */
export function wheelDevice(input: DeviceInput, last: LastWheel | null): WheelDevice {
  // deltaMode before deltaY: Firefox gives a mouse's wheel in pixels once deltaY is read first.
  if (input.deltaMode !== 0) return 'mouse';
  const { deltaX, deltaY, wheelDeltaY } = input;
  if (deltaY !== 0 && deltaY % MAC_NOTCH_PX === 0) return 'mouse';
  if (deltaY !== 0 && wheelDeltaY !== undefined && Math.abs(wheelDeltaY) >= RATIO_MIN_WHEEL_DELTA) {
    const ratio = -wheelDeltaY / deltaY;
    const isMouseRatio = isNear(ratio, MOUSE_RATIO);
    if (
      input.ctrlKey &&
      (ratio > PINCH_RATIO || (Math.abs(deltaY) < NOTCH_MIN_PX && !isMouseRatio))
    )
      return 'trackpad';
    if (isNear(ratio, TOUCHPAD_RATIO) || isNear(ratio, MAC_TRACKPAD_RATIO)) return 'trackpad';
    return 'mouse';
  }
  if (last && input.timeStamp - last.timeStamp < RUN_GAP_MS) return last.device;
  if (deltaX !== 0) return 'trackpad';
  if (!Number.isInteger(deltaY)) return 'trackpad';
  return Math.abs(deltaY) >= NOTCH_MIN_PX ? 'mouse' : 'trackpad';
}

/** How far a trackpad's pinch (or its swipe with Ctrl/⌘) zooms, in zoom levels: in for a spread. */
export function pinchZoom(input: WheelInput, pagePx: number): number {
  // Field by field: a WheelEvent's deltas are getters on its prototype, which a spread leaves out.
  const { deltaY, deltaMode, ctrlKey, metaKey } = input;
  const { y } = wheelPan(
    { deltaX: 0, deltaY, deltaMode, ctrlKey, metaKey, shiftKey: false },
    pagePx,
  );
  return -y * PINCH_ZOOM_PER_PX;
}
