import type { MapLibreMap } from 'maplibre-gl';

/** What the layer-adding functions (addSavedRoutes, addSavedHotspots) are handed. */
export type LayerAdds = Pick<
  MapLibreMap,
  'addSource' | 'addLayer' | 'getLayersOrder' | 'getLayer' | 'hasImage' | 'addImage'
>;

/**
 * `map`, its addLayer and addSource taking our layers and sources unchecked. MapLibre checks each
 * against the spec by serializing the whole style, basemap and all (style.ts, _validate): about
 * 50 ms of main thread at 4x CPU for the routes' and hotspots' adds, in the task that draws them,
 * as the map opens. The map is made with `validateStyle: false` for the same reason (map-view.tsx).
 * Ours are built in code and checked against the spec by unchecked-adds-test. Otherwise as
 * MapLibreMap's own: the style changed, then `_update(true)` to lay it out and draw it.
 */
export function uncheckedAdds(map: MapLibreMap): LayerAdds {
  return {
    addSource: (id, source) => {
      map.style.addSource(id, source, { validate: false });
      return map._update(true);
    },
    addLayer: (layer, before) => {
      map.style.addLayer(layer, before, { validate: false });
      return map._update(true);
    },
    getLayersOrder: () => map.getLayersOrder(),
    getLayer: (id) => map.getLayer(id),
    hasImage: (id) => map.hasImage(id),
    addImage: (id, image, options) => map.addImage(id, image, options),
  };
}
