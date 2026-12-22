import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { holdTaps } from './held-taps';
import { RESTING_LAYERS } from './rail-rest-layers';

/**
 * While a trip is open, the other routes off the map: every resting line switched off, the trip's
 * own lit line left, and the map's taps held (held-taps.ts), so a stray one neither opens a hidden
 * line nor loses the trip: its back button is the way out. Back on as the trip closes. The public
 * map's: the studio keeps every route in sight, and in reach, while it edits.
 *
 * Switched by the layers' own opacity at 0 or 1 with no fade, as the lit layers are
 * (layer-switch.ts): at 0 MapLibre draws nothing of them, at 1 exactly as before, by the program
 * they already have, and a query for the lines on screen still finds them (use-saved-routes.ts).
 */
export function useOthersHidden(map: MapLibreMap | null, isTripOpen: boolean): void {
  useEffect(() => {
    if (!map) return;
    showResting(map, !isTripOpen);
    holdTaps(map, isTripOpen);
    return () => {
      showResting(map, true);
      holdTaps(map, false);
    };
  }, [map, isTripOpen]);
}

function showResting(map: MapLibreMap, isShown: boolean): void {
  const opacity = isShown ? 1 : 0;
  for (const id of RESTING_LAYERS) {
    if (!map.getLayer(id) || (map.getPaintProperty(id, 'line-layer-opacity') ?? 1) === opacity)
      continue;
    map.setPaintProperty(id, 'line-layer-opacity-transition', { duration: 0, delay: 0 });
    map.setPaintProperty(id, 'line-layer-opacity', opacity);
  }
}
