import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS } from '@/features/routes/map/layers';

import { POINT_LAYER, paintPoints } from './draw-point-layers';
import { GHOST_LAYER, ghostIcon } from './ghost-dot';

/**
 * The drawing in its own colour: blue for a route's line, the brand's violet for a hotspot's
 * outline, which is a place and not a way. Its fill is only ever a hotspot's (draw-layers.ts).
 */
export function useDrawColours(map: MapLibreMap | null, isOutline: boolean): void {
  useEffect(() => {
    if (!map?.getLayer(POINT_LAYER)) return;
    const ink = STUDIO_PAINT[isOutline ? 'Paint/draw-outline' : 'Paint/draw-line'];
    map.setPaintProperty(LAYERS.drawFreehand, 'line-color', ink);
    paintPoints(map, isOutline);
    if (map.getLayer(GHOST_LAYER))
      map.setLayoutProperty(GHOST_LAYER, 'icon-image', ghostIcon(isOutline));
  }, [map, isOutline]);
}
