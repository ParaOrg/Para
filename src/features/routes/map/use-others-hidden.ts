import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { holdTaps, type TapHold } from './held-taps';
import { RESTING_LAYERS } from './rail-rest-layers';

/**
 * While a trip is open, the other routes off the map: every resting line switched off, the trip's
 * own lit line left, back on as the trip closes. And the map's taps held (held-taps.ts), so a stray
 * one neither opens a line nor loses the trip: over the trip they are dropped, its back button
 * being the way out; and where a card is one step over another (`isStepOver`: a place's card with
 * the trip behind it, Go here over its place's) each goes back that one step, whatever it lands on.
 * The public map's: the studio keeps every route in sight, and in reach, while it edits.
 *
 * Switched by the layers' own opacity at 0 or 1 with no fade, as the lit layers are
 * (layer-switch.ts): at 0 MapLibre draws nothing of them, at 1 exactly as before, by the program
 * they already have, and a query for the lines on screen still finds them (use-saved-routes.ts).
 */
export function useOthersHidden(
  map: MapLibreMap | null,
  isTripOpen: boolean,
  isStepOver: boolean,
): void {
  useEffect(() => {
    if (!map) return;
    showResting(map, !isTripOpen);
    return () => showResting(map, true);
  }, [map, isTripOpen]);
  const openHold: TapHold | null = isTripOpen ? 'dropped' : null;
  const hold = isStepOver && !isTripOpen ? 'as-empty' : openHold;
  useEffect(() => {
    if (!map) return;
    holdTaps(map, hold);
    return () => holdTaps(map, null);
  }, [map, hold]);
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
