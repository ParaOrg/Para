import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { useLayerReady } from '@/features/routes/map/layers';
import { MAP_FONTS } from '@/features/routes/map/map-fonts';

import { EMPTY, isGeoJSON } from './draw-layers';
import { NUMBERED_ZOOM, POINT_LAYER } from './draw-point-layers';
import type { PointNumbers } from './point-numbers';

const NUMBER_SRC = 'draw-point-numbers';

/** The numbers in the line's points (the studio's Figma, D2), over them; none once it is gone. */
export function usePointNumbers(map: MapLibreMap, numbers: PointNumbers): void {
  const isPointReady = useLayerReady(map, POINT_LAYER);

  useEffect(() => {
    if (!isPointReady) return;
    if (!map.getSource(NUMBER_SRC)) addNumberLayer(map);
    return () => {
      const src = map.getSource(NUMBER_SRC);
      if (isGeoJSON(src)) src.setData(EMPTY);
    };
  }, [map, isPointReady]);

  useEffect(() => {
    const src = map.getSource(NUMBER_SRC);
    if (isPointReady && isGeoJSON(src)) src.setData(numbers);
  }, [map, isPointReady, numbers]);
}

function addNumberLayer(map: MapLibreMap): void {
  map.addSource(NUMBER_SRC, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: NUMBER_SRC,
    type: 'symbol',
    source: NUMBER_SRC,
    // As far out as the points have room for them (draw-point-layers.ts); a selected one always has.
    filter: ['any', ['get', 'selected'], ['>=', ['zoom'], NUMBERED_ZOOM]],
    layout: {
      'text-field': ['get', 'number'],
      'text-font': MAP_FONTS.semiBold,
      'text-size': 13,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: { 'text-color': STUDIO_PAINT['Paint/draw-point'] },
  });
}
