import type { MapLibreMap } from 'maplibre-gl';

import {
  isZoomWheel,
  pinchZoom,
  wheelDevice,
  wheelPan,
  type LastWheel,
  type PanPixels,
} from './wheel-navigation';

/**
 * The public map's wheel, as Apple Maps reads a trackpad (wheel-navigation.ts): a two-finger swipe
 * pans the map by its own deltas, and a pinch (or Ctrl/⌘ with a swipe) zooms about the pointer, as
 * far as the fingers spread. The wheels of one frame are added up and the map moves once, in that
 * frame, with no glide on top, so it stops when the fingers stop. A mouse's wheel goes on, untouched,
 * to MapLibre's scroll zoom, which zooms about the pointer as it always has. Each move carries its
 * wheel as `originalEvent`, as MapLibre's own gestures do, so "Where am I" lets go of the camera on
 * it (useCameraLetGo). Touch, the keys and a drag are MapLibre's still. Returns the stop.
 *
 * Safari's own pinch events (gesturestart, gesturechange) are not read: where Safari sends a pinch
 * as Ctrl+wheel it zooms here, and where it does not, it does what it did before.
 */
export function followTrackpadWheel(map: MapLibreMap): () => void {
  const container = map.getCanvasContainer();
  let last: LastWheel | null = null;
  let pan: PanPixels = { x: 0, y: 0 };
  let zoom = 0;
  let around: [number, number] = [0, 0];
  let wheel: WheelEvent | null = null;
  let frame: number | null = null;

  const move = () => {
    frame = null;
    const data = { originalEvent: wheel };
    if (pan.x !== 0 || pan.y !== 0) map.panBy([pan.x, pan.y], { duration: 0 }, data);
    if (zoom !== 0) {
      const at = map.unproject(around);
      map.easeTo({ zoom: map.getZoom() + zoom, around: at, duration: 0 }, data);
    }
    pan = { x: 0, y: 0 };
    zoom = 0;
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
      zoom += pinchZoom(event, pagePx);
      const box = container.getBoundingClientRect();
      around = [event.clientX - box.left, event.clientY - box.top];
    } else {
      const by = wheelPan(event, pagePx);
      pan = { x: pan.x + by.x, y: pan.y + by.y };
    }
    wheel = event;
    frame ??= requestAnimationFrame(move);
  };

  // Capturing, so it hears the wheel before MapLibre's own listener here does.
  container.addEventListener('wheel', handleWheel, { capture: true, passive: false });
  return () => {
    container.removeEventListener('wheel', handleWheel, { capture: true });
    if (frame !== null) cancelAnimationFrame(frame);
  };
}
