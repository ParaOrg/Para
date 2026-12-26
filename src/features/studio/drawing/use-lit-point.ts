import type { MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { useEffect, useState } from 'react';

import { featuresUnder } from '@/features/routes/map/hover-query';
import { useLayerReady } from '@/features/routes/map/layers';

import { POINT_LAYER, POINT_SRC } from './draw-point-layers';
import { createLitPoint, type LitPoint } from './lit-point';

/**
 * The map's side of the lit point (lit-point.ts): the point under the mouse is lit, and whichever
 * is lit, from here or from the points list, has its halo on the map. Nothing is lit once the
 * drawing gains or loses a point, whose rows and points no longer match.
 */
export function useLitPoint(map: MapLibreMap | null, isDrawing: boolean, count: number): LitPoint {
  const [lit] = useState(createLitPoint);
  const isPointReady = useLayerReady(map, POINT_LAYER);

  useEffect(() => {
    if (!map || !isDrawing || !isPointReady) return;
    let shown: number | null = null;
    const show = () => {
      if (shown !== null) map.setFeatureState({ source: POINT_SRC, id: shown }, { lit: false });
      shown = lit.get();
      if (shown !== null) map.setFeatureState({ source: POINT_SRC, id: shown }, { lit: true });
    };
    let underMouse: number | null = null;
    const handleMove = (e: MapMouseEvent) => {
      const index: unknown = featuresUnder(map, e, [POINT_LAYER])[0]?.properties.index;
      underMouse = typeof index === 'number' ? index : null;
      lit.set(underMouse);
    };
    // The panel floats over the map: a mouse gone straight onto a row has lit the row's point
    // before the map hears that it left.
    const handleOut = () => {
      if (lit.get() === underMouse) lit.set(null);
      underMouse = null;
    };
    const stopListening = lit.subscribe(show);
    map.on('mousemove', handleMove);
    map.on('mouseout', handleOut);
    return () => {
      map.off('mousemove', handleMove);
      map.off('mouseout', handleOut);
      lit.set(null);
      stopListening();
    };
  }, [map, isDrawing, isPointReady, count, lit]);

  return lit;
}
