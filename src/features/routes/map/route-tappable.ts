import type { MapLibreMap } from 'maplibre-gl';

/** The one direction a tap on a line may land on, per map, while the others are off it. */
const onlyTappable = new WeakMap<MapLibreMap, string>();

/**
 * The direction a tap on `map`'s lines keeps to (tapTargets): the open trip's, while the other
 * routes are off the map (useOthersHidden). Null: any line takes a tap.
 */
export function tappableRoute(map: MapLibreMap): string | null {
  return onlyTappable.get(map) ?? null;
}

/** Keeps a tap on `map`'s lines to `directionId`; null lets any line take one again. */
export function setTappableRoute(map: MapLibreMap, directionId: string | null): void {
  if (directionId === null) onlyTappable.delete(map);
  else onlyTappable.set(map, directionId);
}
