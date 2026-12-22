import type { MapLibreMap } from 'maplibre-gl';

/** The maps whose taps are held: nothing a tap on the map itself lands on answers. */
const held = new WeakSet<MapLibreMap>();

/**
 * Whether `map`'s taps are held, as they are while the public map's trip is open
 * (useOthersHidden): its lines, its hotspots and its empty ground then let a tap by, and no hand
 * shows over them. The marks drawn over the map (a hintuan on the trip, an end's name) are buttons
 * of their own and still answer.
 */
export function areTapsHeld(map: MapLibreMap): boolean {
  return held.has(map);
}

/** Holds `map`'s taps, or lets them go again. */
export function holdTaps(map: MapLibreMap, isHeld: boolean): void {
  if (isHeld) held.add(map);
  else held.delete(map);
}
