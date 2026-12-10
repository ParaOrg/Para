import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, type RefObject } from 'react';

import { isLocationGranted, type CommuterLocationHandle } from '@/features/locator';
import { openingView } from '@/features/routes/map/opening-view';

/**
 * The public map's camera as it first looks, after MapView made it on its opening view
 * (openingView, its `openOn`):
 *
 * - A view later than MapView waits for: the map was made at its centre, and goes to the view as
 *   it comes, unless it has moved by then (a finger, the locator). A resize or the 3D view's tilt
 *   moves neither its centre nor its zoom.
 * - A commuter whose browser already allows their location is located at once, as a tap on the
 *   locator would, so its first fix brings the camera to them at the zoom it is at. Asked only of a
 *   browser that answers "granted": no prompt, and nothing leaves the phone (ADR 0004).
 */
export function useOpeningCamera(
  map: MapLibreMap | null,
  locator: RefObject<CommuterLocationHandle | null>,
) {
  useEffect(() => {
    if (!map) return;
    let isCancelled = false;
    const [readyAt, readyZoom] = [map.getCenter(), map.getZoom()];
    void openingView().then((view) => {
      const isStill = map.getZoom() === readyZoom && map.getCenter().distanceTo(readyAt) === 0;
      if (view && !isCancelled && isStill && readyZoom !== view.zoom) map.jumpTo(view);
    });
    void isLocationGranted().then((isGranted) => {
      if (isGranted && !isCancelled) locator.current?.locate();
    });
    return () => {
      isCancelled = true;
    };
  }, [map, locator]);
}
