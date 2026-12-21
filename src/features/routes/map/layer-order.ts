import type { MapLibreMap } from 'maplibre-gl';

/**
 * Moves `id` right under `under` when it is drawn over it, as a design switch leaves a layer of
 * ours that goes under one of the design's own: carried to the top (basemap.ts' styleTransform),
 * while that one is added again where it belongs. A layer already under `under` is not moved, so
 * the `styledata` a move brings moves nothing more.
 */
export function keepLayerUnder(
  map: Pick<MapLibreMap, 'getLayersOrder' | 'moveLayer'>,
  id: string,
  under: string,
): void {
  const order = map.getLayersOrder();
  const below = order.indexOf(under);
  if (below >= 0 && order.indexOf(id) > below) map.moveLayer(id, under);
}
