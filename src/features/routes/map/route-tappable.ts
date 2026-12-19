import type { MapGeoJSONFeature, MapLibreMap } from 'maplibre-gl';

/** The one direction a tap on a line may land on, per map, while the others are off it. */
const onlyTappable = new WeakMap<MapLibreMap, string>();

/**
 * Whether a line's feature on `map` takes a tap or the hand (tapTargets, use-route-taps): only the
 * open trip's while the other routes are off the map (useOthersHidden), as a hidden line is still
 * there to the map's own queries; any line otherwise.
 */
export function takesTap(map: MapLibreMap, feature: MapGeoJSONFeature): boolean {
  const only = onlyTappable.get(map);
  return only === undefined || feature.properties?.id === only;
}

/** Keeps a tap on `map`'s lines to `directionId`; null lets any line take one again. */
export function setTappableRoute(map: MapLibreMap, directionId: string | null): void {
  if (directionId === null) onlyTappable.delete(map);
  else onlyTappable.set(map, directionId);
}
