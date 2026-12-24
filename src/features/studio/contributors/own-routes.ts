import type { MapLibreMap } from 'maplibre-gl';

/** Every layer of the routes and hotspots Para has published is named so (saved-routes-layers.ts and its neighbours). */
const OWN = 'saved-';

/** The layers this turned off: the ones to turn on again, and no other. */
export type HiddenLayers = Set<string>;

/** Takes Para's own routes and their hotspots out of sight, keeping in `hidden` which it hid. */
export function hideOwnRoutes(map: MapLibreMap, hidden: HiddenLayers): void {
  for (const id of map.getLayersOrder()) {
    if (!id.startsWith(OWN) || map.getLayoutProperty(id, 'visibility') === 'none') continue;
    map.setLayoutProperty(id, 'visibility', 'none');
    hidden.add(id);
  }
}

/** Brings back every layer `hidden` holds. */
export function showOwnRoutes(map: MapLibreMap, hidden: HiddenLayers): void {
  for (const id of hidden) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
  hidden.clear();
}
