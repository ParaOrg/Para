import type { GeoJSONSource, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import { LAYERS, useLayerReady } from '@/features/routes/map/layers';
import type { LngLat } from '@/shared/utils/geo';

import { DRAW_LINE_WIDTH } from './draw-layers';

/** The line published now, under the one being drawn (the studio's Figma, E7). */
const SOURCE = 'draw-published-line';
const CASING_LAYER = 'draw-published-line-casing';
const LINE_LAYER = 'draw-published-line';

/** Shows `line` on the map, under the drawn line, while its component is there. */
export function usePublishedLineLayer(map: MapLibreMap, line: readonly LngLat[]): void {
  // A change of basemap takes every layer off, and the drawn line's coming back brings this one's.
  const isReady = useLayerReady(map, LAYERS.drawCasing);

  useEffect(() => {
    if (!isReady) return;
    const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
    map.addSource(SOURCE, {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: [...line] },
      } satisfies Parameters<GeoJSONSource['setData']>[0],
    });
    map.addLayer(
      {
        id: CASING_LAYER,
        type: 'line',
        source: SOURCE,
        layout,
        paint: { 'line-color': MAP_PAINT['Paint/casing'], 'line-width': 9 },
      },
      LAYERS.drawCasing,
    );
    map.addLayer(
      {
        id: LINE_LAYER,
        type: 'line',
        source: SOURCE,
        layout,
        paint: {
          'line-color': MAP_COLOURS['Map/RouteLine/surface-default'],
          'line-width': DRAW_LINE_WIDTH,
        },
      },
      LAYERS.drawCasing,
    );
    return () => {
      for (const layer of [CASING_LAYER, LINE_LAYER])
        if (map.getLayer(layer)) map.removeLayer(layer);
      if (map.getSource(SOURCE)) map.removeSource(SOURCE);
    };
  }, [map, isReady, line]);
}
