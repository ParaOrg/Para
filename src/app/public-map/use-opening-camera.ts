import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type RefObject } from 'react';

import { isLocationGranted, type CommuterLocationHandle } from '@/features/locator';
import { openingView } from '@/features/routes/map/opening-view';
import { isSheetMove } from '@/features/routes/map/sheet-move';

/** The map's position when the camera first saw it: a later view goes there only if it is unmoved. */
interface OpeningAt {
  map: MapLibreMap;
  center: ReturnType<MapLibreMap['getCenter']>;
  zoom: number;
}

/**
 * The public map's camera as it first looks, after MapView made it on its opening view
 * (openingView, its `openOn`):
 *
 * - A view later than MapView waits for: the map was made at its centre, and goes to the view as
 *   it comes, unless it has moved by then (a finger, the locator). A resize or the 3D view's tilt
 *   moves neither its centre nor its zoom; a sheet moved takes the centre with it, and is no move.
 * - A commuter whose browser already allows their location is located at once, as a tap on the
 *   locator would, so its first fix brings the camera to them at the zoom it is at. Asked only of a
 *   browser that answers "granted": no prompt, and nothing leaves the phone (ADR 0004).
 * - With no view (the index did not load), it asks again once the routes have loaded.
 */
export function useOpeningCamera(
  map: MapLibreMap | null,
  locator: RefObject<CommuterLocationHandle | null>,
  hasDirections: boolean,
) {
  /** Keep the first map position across direction reloads, so a late result does not undo a pan. */
  const openingAt = useRef<OpeningAt | null>(null);

  useEffect(() => {
    if (!map) return;
    if (openingAt.current?.map !== map) {
      openingAt.current = { map, center: map.getCenter(), zoom: map.getZoom() };
    }
    const opening = openingAt.current;
    let isCancelled = false;
    const isStill = () =>
      map.getZoom() === opening.zoom && map.getCenter().distanceTo(opening.center) === 0;
    let wasStill = false;
    const handleMoveStart = (event: object) => {
      wasStill = isSheetMove(event) && isStill();
    };
    const handleMove = (event: object) => {
      if (wasStill && isSheetMove(event)) opening.center = map.getCenter();
    };
    map.on('movestart', handleMoveStart);
    map.on('move', handleMove);
    void openingView()
      .then((view) => {
        if (view && !isCancelled && isStill() && opening.zoom !== view.zoom) map.jumpTo(view);
      })
      // Only a bug rejects here: openingIndex turns a failed index into null. The map stays
      // where MapView made it.
      .catch((error: unknown) => console.warn('The opening view could not be worked out', error));
    return () => {
      isCancelled = true;
      map.off('movestart', handleMoveStart);
      map.off('move', handleMove);
    };
  }, [map, hasDirections]);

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
