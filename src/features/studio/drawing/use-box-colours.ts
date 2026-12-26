import type { ExpressionSpecification, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS } from '@/features/routes/map/layers';
import type { HotspotKind } from '@/features/routes/model/hotspots';

import { AREA_FILL_LAYER } from './draw-layers';
import { POINT_LAYER, SELECTED_LAYER } from './draw-point-layers';

/**
 * The box being drawn in its kind's colour, as it is once it is on the map: green for a hintuan,
 * blue for a terminal (the studio's Figma, G1). Called after the drawing's own colours
 * (useDrawColours), which it stands over while a box is drawn.
 */
export function useBoxColours(map: MapLibreMap | null, kind: HotspotKind | null): void {
  useEffect(() => {
    if (!kind || !map?.getLayer(POINT_LAYER)) return;
    const ink = STUDIO_PAINT[`Paint/draw-${kind}`];
    const casing = MAP_PAINT['Paint/casing'];
    map.setPaintProperty(AREA_FILL_LAYER, 'fill-color', ink);
    map.setPaintProperty(LAYERS.drawFreehand, 'line-color', ink);
    map.setPaintProperty(SELECTED_LAYER, 'circle-color', STUDIO_PAINT[`Paint/draw-${kind}-halo`]);
    const isSelected: ExpressionSpecification = ['get', 'selected'];
    map.setPaintProperty(POINT_LAYER, 'circle-color', ['case', isSelected, ink, casing]);
    map.setPaintProperty(POINT_LAYER, 'circle-stroke-color', ['case', isSelected, casing, ink]);
  }, [map, kind]);
}
