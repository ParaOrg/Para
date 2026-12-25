import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS, layerAbove, useLayerReady } from '@/features/routes/map/layers';

import { DRAW_LINE_WIDTH, LINE_SRC } from './draw-layers';

/** The layers that mark the stretches drawn by hand, which the suites read. */
export const BY_HAND_LAYER = 'draw-by-hand';
const BY_HAND_DASH_LAYER = 'draw-by-hand-dashes';

/**
 * Show on route: the stretches drawn by hand marked on the map, orange and broken by white
 * dashes, so that the pattern says it as well as the colour. Over the line, under its chevrons.
 */
export function useByHandMarks(map: MapLibreMap | null, isShown: boolean): void {
  const isLineReady = useLayerReady(map, LAYERS.drawFreehand);

  useEffect(() => {
    if (!map || !isLineReady) return;
    if (!map.getLayer(BY_HAND_LAYER)) addByHandLayers(map);
    for (const id of [BY_HAND_LAYER, BY_HAND_DASH_LAYER])
      map.setLayoutProperty(id, 'visibility', isShown ? 'visible' : 'none');
  }, [map, isLineReady, isShown]);
}

function addByHandLayers(map: MapLibreMap): void {
  const above = layerAbove(map, LAYERS.drawFreehand);
  const across = DRAW_LINE_WIDTH + 2;
  map.addLayer(
    {
      id: BY_HAND_LAYER,
      type: 'line',
      source: LINE_SRC,
      filter: ['==', ['get', 'snap'], 'freehand'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': STUDIO_PAINT['Paint/draw-by-hand'], 'line-width': across },
    },
    above,
  );
  map.addLayer(
    {
      id: BY_HAND_DASH_LAYER,
      type: 'line',
      source: LINE_SRC,
      filter: ['==', ['get', 'snap'], 'freehand'],
      paint: {
        'line-color': MAP_PAINT['Paint/casing'],
        'line-width': across,
        'line-dasharray': [0.5, 1],
      },
    },
    above,
  );
}
