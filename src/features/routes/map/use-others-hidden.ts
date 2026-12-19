import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { RESTING_LAYERS } from './rail-rest-layers';
import { setTappableRoute } from './route-tappable';

/**
 * While a trip is open (`tripId`), the other routes off the map: every resting line switched off,
 * the trip's own lit line left, and a tap on a line kept to the trip's (tapTargets), so a hidden
 * line under the finger opens nothing. Back on as the trip closes. The public map's: the studio
 * keeps every route in sight while it edits.
 *
 * Switched by the layers' own opacity at 0 or 1 with no fade, as the lit layers are
 * (layer-switch.ts): at 0 MapLibre draws nothing of them, at 1 exactly as before, by the program
 * they already have, and a query for the lines on screen still finds them (use-saved-routes.ts).
 */
export function useOthersHidden(map: MapLibreMap | null, tripId: string | null): void {
  const isHidden = tripId !== null;
  useEffect(() => {
    if (!map) return;
    showResting(map, !isHidden);
    return () => showResting(map, true);
  }, [map, isHidden]);
  useEffect(() => {
    if (!map) return;
    setTappableRoute(map, tripId);
    return () => setTappableRoute(map, null);
  }, [map, tripId]);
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
