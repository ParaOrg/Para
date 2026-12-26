import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS, layerAbove, useLayerReady } from '@/features/routes/map/layers';

import { DRAW_LINE_WIDTH, LINE_SRC } from './draw-layers';

/** The stretches drawn by hand, dotted: the layer the suites read, and the white under its dots. */
export const BY_HAND_LAYER = 'draw-by-hand';
const BY_HAND_CASING_LAYER = 'draw-by-hand-casing';

/**
 * The stretches drawn by hand marked on the map (the studio's Figma, D4 and D5): dotted in orange
 * over white, so that the pattern says it as well as the colour. Over the line, under its chevrons.
 */
export function useByHandMarks(map: MapLibreMap | null, isShown: boolean): void {
  const isLineReady = useLayerReady(map, LAYERS.drawFreehand);

  useEffect(() => {
    if (!map || !isLineReady) return;
    if (!map.getLayer(BY_HAND_LAYER)) addByHandLayers(map);
    for (const id of [BY_HAND_CASING_LAYER, BY_HAND_LAYER])
      map.setLayoutProperty(id, 'visibility', isShown ? 'visible' : 'none');
  }, [map, isLineReady, isShown]);
}

function addByHandLayers(map: MapLibreMap): void {
  const above = layerAbove(map, LAYERS.drawFreehand);
  map.addLayer(
    {
      id: BY_HAND_CASING_LAYER,
      type: 'line',
      source: LINE_SRC,
      filter: ['==', ['get', 'snap'], 'freehand'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': MAP_PAINT['Paint/casing'], 'line-width': DRAW_LINE_WIDTH + 2 },
    },
    above,
  );
  map.addLayer(
    {
      id: BY_HAND_LAYER,
      type: 'line',
      source: LINE_SRC,
      filter: ['==', ['get', 'snap'], 'freehand'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': STUDIO_PAINT['Paint/draw-by-hand'],
        'line-width': DRAW_LINE_WIDTH + 1,
        'line-dasharray': [0, 1.7],
      },
    },
    above,
  );
}
