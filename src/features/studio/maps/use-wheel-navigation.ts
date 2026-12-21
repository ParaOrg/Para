import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { isZoomWheel, wheelPan, type PanPixels } from '@/features/routes/map/wheel-navigation';

/** A computer's pointer: a mouse or a trackpad, where the wheel is Figma's. */
const FINE_POINTER = '(pointer: fine)';

/** Rides on the wheel's own camera moves, so its 'movestart' tells them from any other. */
const WHEEL_PAN = { isWheelPan: true };

/**
 * The studio map's wheel on a computer, as Figma's canvas (wheel-navigation.ts): the wheel pans
 * up and down and Shift+wheel left and right, by its own deltas, with no glide on top: the
 * wheels of one frame are added up and the map moves once, in that frame, so it stops when the
 * fingers stop. Ctrl/⌘+wheel and a pinch are left to MapLibre's own scroll zoom. A touch screen
 * keeps MapLibre's gestures. Any other camera move (a jump, a fly, a fit, a search pick, a drag)
 * drops a pan still waiting for its frame, so it lands where it was sent.
 */
export function useWheelNavigation(map: MapLibreMap | null): void {
  useEffect(() => {
    if (!map || !window.matchMedia(FINE_POINTER).matches) return;
    const container = map.getCanvasContainer();
    let pending: PanPixels = { x: 0, y: 0 };
    let frame: number | null = null;

    const pan = () => {
      frame = null;
      const by = pending;
      pending = { x: 0, y: 0 };
      map.panBy([by.x, by.y], { duration: 0 }, WHEEL_PAN);
    };

    const dropPending = (event: object) => {
      if ('isWheelPan' in event) return;
      pending = { x: 0, y: 0 };
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    };

    const handleWheel = (event: WheelEvent) => {
      // Ctrl/⌘ or a pinch goes on to MapLibre's scroll zoom, on this same element.
      if (isZoomWheel(event)) return;
      // A pan is the studio's alone: MapLibre's zoom never hears it, nor the page scrolls.
      event.preventDefault();
      event.stopPropagation();
      const by = wheelPan(event, container.clientHeight);
      pending = { x: pending.x + by.x, y: pending.y + by.y };
      frame ??= requestAnimationFrame(pan);
    };

    // Capturing, so it hears the wheel before MapLibre's own listener here does.
    container.addEventListener('wheel', handleWheel, { capture: true, passive: false });
    map.on('movestart', dropPending);
    return () => {
      container.removeEventListener('wheel', handleWheel, { capture: true });
      map.off('movestart', dropPending);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [map]);
}
