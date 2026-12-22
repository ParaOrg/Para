import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { clearGoHereWalks, drawGoHereWalks, type GoHereWalkEnds } from './go-here-walk-layers';
import { LAYERS, useLayerReady } from './layers';

interface GoHereWalksProps {
  map: MapLibreMap;
  /** The open trip's walks; null while no Go here trip is open, and nothing is drawn. */
  walks: GoHereWalkEnds | null;
}

/**
 * Go here's two walks on the map, as dashed straight lines (go-here-walk-layers.ts), while its trip
 * is open, and gone when it closes. Drawn once the routes are on the map, to lie under their rim.
 * The map alone shows them: the trip card says each walk in words (walkInWords), so a screen
 * reader hears them there.
 */
export function GoHereWalks({ map, walks }: GoHereWalksProps) {
  const isRoutesReady = useLayerReady(map, LAYERS.routesCasing);
  useEffect(() => {
    if (!isRoutesReady || !walks) return;
    drawGoHereWalks(map, walks);
    return () => clearGoHereWalks(map);
  }, [map, isRoutesReady, walks]);
  return null;
}
