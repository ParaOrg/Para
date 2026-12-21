import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useState } from 'react';

import { routesDrawn } from './saved-routes-layers';

type DrawnMap = Pick<MapLibreMap, 'on' | 'off'> & Parameters<typeof routesDrawn>[0];

/**
 * Runs `then` once, at the map's first 'idle' with the routes drawn on it: every basemap tile in
 * view drawn, the streets and their names with them, nothing still on its way, and the routes in
 * their source (routesDrawn). An 'idle' before the routes come (a map file slow to arrive) does
 * not count. Returns the cancel.
 */
export function whenOpeningDrawn(map: DrawnMap, then: () => void): () => void {
  const handleIdle = () => {
    if (!routesDrawn(map)) return;
    map.off('idle', handleIdle);
    then();
  };
  map.on('idle', handleIdle);
  return () => map.off('idle', handleIdle);
}

/**
 * True from the public map's opening drawn, streets and routes (whenOpeningDrawn): what waits
 * for the map rather than cover it while it loads, such as the install prompt. For the public map
 * only: it hands its map over as its style loads, before any tile, so the first such 'idle' is
 * never missed. The studio hands its map over at 'load', which may be too late. An 'idle' with
 * none of the routes in view does not count either: it waits for the next one with them.
 */
export function useOpeningDrawn(map: MapLibreMap | null): boolean {
  const [isDrawn, setIsDrawn] = useState(false);
  useEffect(() => {
    if (!map || isDrawn) return;
    return whenOpeningDrawn(map, () => setIsDrawn(true));
  }, [map, isDrawn]);
  return isDrawn;
}
