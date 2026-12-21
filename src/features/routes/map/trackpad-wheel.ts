import type { MapLibreMap } from 'maplibre-gl';

import { pinchZoom, wheelDevice, type LastWheel } from './wheel-device';
import { isZoomWheel, wheelPan, type PanPixels } from './wheel-navigation';

/**
 * Each frame's move carries this id, so the next takes over from it with no 'moveend' between.
 * On a MapLibre upgrade: `easeId` is MapLibre's own and undocumented (camera.ts, _afterEase); lost,
 * a swipe is only one move a frame again, each with its 'moveend', and still pans as it should.
 */
const EASE_ID = 'trackpad-wheel';

/** How long after the last wheel the move ends: one 'moveend', as MapLibre's scroll zoom waits. */
const MOVE_END_MS = 200;

/** At its end at once: the ease only holds the move open after it, never glides to it. */
const AT_ONCE = () => 1;

/** What one frame's wheels ask: a pan, in pixels, and a zoom about a point on the map. */
interface Step {
  pan: PanPixels;
  zoom: number;
  around: [number, number];
}

const noStep = (): Step => ({ pan: { x: 0, y: 0 }, zoom: 0, around: [0, 0] });

/**
 * The public map's wheel, as Apple Maps reads a trackpad (wheel-navigation.ts, wheel-device.ts):
 * a two-finger swipe pans the map by its own deltas, and a pinch (or Ctrl/⌘ with a swipe) zooms
 * about the pointer, as far as the fingers spread. The wheels of one frame are added up and the
 * map is moved to them in that frame, with no glide on top, so it stops when the fingers stop. A
 * mouse's wheel goes on, untouched, to MapLibre's scroll zoom, which zooms about the pointer as
 * it always has. Touch, the keys and a drag are MapLibre's still. Returns the stop.
 *
 * A swipe is one move, as a drag is: each frame's ease reaches its end at once and then holds
 * the move open for MOVE_END_MS, and the next frame's takes over from it (MapLibre's easeId), so
 * 'movestart' comes once and 'moveend' once, after the last wheel. What redraws at each
 * 'moveend' (the establishments' cells) does so once, not sixty times a second. Each move carries
 * its wheel as `originalEvent`, as MapLibre's own gestures do, so "Where am I" lets go of the
 * camera on it (useCameraLetGo).
 *
 * Safari's own pinch events (gesturestart, gesturechange) are not read: where Safari sends a pinch
 * as Ctrl+wheel it zooms here, and where it does not, it does what it did before.
 */
export function followTrackpadWheel(map: MapLibreMap): () => void {
  const container = map.getCanvasContainer();
  let last: LastWheel | null = null;
  let pending = noStep();
  // The step sent to MapLibre and not yet drawn: an ease stopped before its first frame never
  // moved the map, so its step goes again with the next.
  let sent: Step | null = null;
  let stepCount = 0;
  let wheel: WheelEvent | null = null;
  let frame: number | null = null;

  const move = () => {
    frame = null;
    if (sent) {
      pending.pan = { x: pending.pan.x + sent.pan.x, y: pending.pan.y + sent.pan.y };
      if (pending.zoom === 0) pending.around = sent.around;
      pending.zoom += sent.zoom;
    }
    stepCount += 1;
    const data = { originalEvent: wheel, trackpadStep: stepCount };
    // Essential: the ease is no motion of its own, so a reduced-motion setting keeps it one move.
    const options = { duration: MOVE_END_MS, easing: AT_ONCE, easeId: EASE_ID, essential: true };
    if (pending.zoom !== 0) {
      // A zoom and a pan in one frame: the zoom now, the pan the frame after.
      const at = map.unproject(pending.around);
      map.easeTo({ ...options, zoom: map.getZoom() + pending.zoom, around: at }, data);
      sent = { ...noStep(), zoom: pending.zoom, around: pending.around };
      pending = { ...noStep(), pan: pending.pan };
      if (pending.pan.x !== 0 || pending.pan.y !== 0) frame = requestAnimationFrame(move);
    } else {
      map.panBy([pending.pan.x, pending.pan.y], options, data);
      sent = { ...noStep(), pan: pending.pan };
      pending = noStep();
    }
  };

  const handleMove = (event: object) => {
    if ('trackpadStep' in event && event.trackpadStep === stepCount) sent = null;
  };
  // Any other move (a fly, a drag, MapLibre's zoom) takes the camera: a step it stopped is dropped.
  const handleMoveStart = (event: object) => {
    if (!('trackpadStep' in event)) sent = null;
  };

  const handleWheel = (event: WheelEvent) => {
    const device = wheelDevice(event, last);
    last = { device, timeStamp: event.timeStamp };
    // A mouse's wheel goes on to MapLibre's scroll zoom, on this same element.
    if (device === 'mouse') return;
    // A trackpad's is this map's alone: MapLibre's zoom never hears it, nor the page scrolls, nor
    // a sideways swipe takes the browser back a page.
    event.preventDefault();
    event.stopPropagation();
    const pagePx = container.clientHeight;
    if (isZoomWheel(event)) {
      const zoom = pinchZoom(event, pagePx);
      // One wheel the reading gets wrong must not leave the camera at NaN for every step after.
      if (![zoom, event.clientX, event.clientY].every(Number.isFinite)) return;
      pending.zoom += zoom;
      const box = container.getBoundingClientRect();
      pending.around = [event.clientX - box.left, event.clientY - box.top];
    } else {
      const by = wheelPan(event, pagePx);
      if (!Number.isFinite(by.x) || !Number.isFinite(by.y)) return;
      pending.pan = { x: pending.pan.x + by.x, y: pending.pan.y + by.y };
    }
    wheel = event;
    frame ??= requestAnimationFrame(move);
  };

  // Capturing, so it hears the wheel before MapLibre's own listener here does.
  container.addEventListener('wheel', handleWheel, { capture: true, passive: false });
  map.on('move', handleMove);
  map.on('movestart', handleMoveStart);
  return () => {
    container.removeEventListener('wheel', handleWheel, { capture: true });
    map.off('move', handleMove);
    map.off('movestart', handleMoveStart);
    if (frame !== null) cancelAnimationFrame(frame);
  };
}
