import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type RefObject } from 'react';

import { isLocationGranted, type CommuterLocationHandle } from '@/features/locator';
import { openingView } from '@/features/routes/map/opening-view';
import type { Direction } from '@/features/routes/model/routes';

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
  directions: readonly Direction[],
) {
  /** Keep the first map position across direction reloads, so a late result does not undo a pan. */
  const openingAt = useRef<{
    map: MapLibreMap;
    center: ReturnType<MapLibreMap['getCenter']>;
    zoom: number;
  } | null>(null);

  useEffect(() => {
    if (!map) return;
    if (openingAt.current?.map !== map)
      openingAt.current = { map, center: map.getCenter(), zoom: map.getZoom() };
    const opening = openingAt.current;
    if (!opening) return;
    let isCancelled = false;
    void openingView()
      .then((view) => {
        const isStill =
          map.getZoom() === opening.zoom && map.getCenter().distanceTo(opening.center) === 0;
        if (view && !isCancelled && isStill && opening.zoom !== view.zoom) map.jumpTo(view);
      })
      .catch(() => undefined);
    return () => {
      isCancelled = true;
    };
  }, [map, directions]);

  useEffect(() => {
    if (!map) return;
    let isCancelled = false;
    void isLocationGranted().then((isGranted) => {
      if (isGranted && !isCancelled) locator.current?.locate();
    });
    return () => {
      isCancelled = true;
    };
  }, [map, locator]);
}
