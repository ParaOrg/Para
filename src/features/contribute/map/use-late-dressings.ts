import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';

import { applyBasemap, BASEMAPS, readBasemap } from '@/features/routes/map/basemap';
import { areDressingsLoaded, loadDressings } from '@/features/routes/map/dressings-loader';
import { readLocationLabels } from '@/features/routes/map/location-labels';

/**
 * The design set again once, dressed, when its dressings' chunk comes after the map was made:
 * the contributor page never waits for it (MAKE_STYLE), and Monochrome's name tiers and Coloured's
 * palette are in it. The design switch's own path (applyBasemap) carries the trail, the routes and
 * the camera across. The page has no design or labels switch, so the design and labels read here
 * are the ones its MapView read as it made the map.
 */
export function useLateDressings(map: MapLibreMap | null, isMapLoaded: boolean): void {
  // Already here as the page opened: every map it makes is dressed from the start.
  const [wereLoadedFirst] = useState(areDressingsLoaded);
  const dressedMap = useRef<MapLibreMap | null>(null);
  useEffect(() => {
    if (!map || !isMapLoaded || wereLoadedFirst || dressedMap.current === map) return;
    let isGone = false;
    void loadDressings().then(() => {
      if (isGone || !areDressingsLoaded()) return;
      dressedMap.current = map;
      applyBasemap(map, readBasemap(BASEMAPS), readLocationLabels('contribute'));
    });
    return () => {
      isGone = true;
    };
  }, [map, isMapLoaded, wereLoadedFirst]);
}
