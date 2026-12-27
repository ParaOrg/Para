import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import {
  clearGoHereWalks,
  drawGoHereWalks,
  type GoHereWalkEnds,
  type StreetWalks,
} from './go-here-walk-layers';
import { LAYERS, useLayerReady } from './layers';

interface GoHereWalksProps {
  map: MapLibreMap;
  /** The open trip's walks; null while no Go here trip is open, and nothing is drawn. */
  walks: GoHereWalkEnds | null;
  /** Those of them found along the streets. */
  streetWalks: StreetWalks;
}

/**
 * Go here's two walks on the map, dashed (go-here-walk-layers.ts), while its trip is open, and gone
 * when it closes. Drawn once the routes are on the map, to lie under their rim. The map alone shows
 * them: the trip card says each walk in words (goHereSteps), so a screen reader hears them there.
 */
export function GoHereWalks({ map, walks, streetWalks }: GoHereWalksProps) {
  const isRoutesReady = useLayerReady(map, LAYERS.routesCasing);
  const isDrawn = isRoutesReady && walks !== null;
  useEffect(() => {
    if (isRoutesReady && walks) drawGoHereWalks(map, walks, streetWalks);
  }, [map, isRoutesReady, walks, streetWalks]);
  // Apart from the drawing, so a walk found takes the straight line's place with no empty frame.
  useEffect(() => {
    if (!isDrawn) return;
    return () => clearGoHereWalks(map);
  }, [map, isDrawn]);
  return null;
}
