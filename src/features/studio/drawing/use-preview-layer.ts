import type { MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS, useLayerReady } from '@/features/routes/map/layers';

import { DRAW_LINE_WIDTH, EMPTY } from './draw-layers';

/** The road Snap offers from the line's last point (useSnapPreview). */
export const PREVIEW_SOURCE = 'draw-preview';
const PREVIEW_LAYER = 'draw-preview-line';

/** Puts the preview's layer under the drawn line; true once the line's own layers are on the map. */
export function usePreviewLayer(map: MapLibreMap | null): boolean {
  const isCasingReady = useLayerReady(map, LAYERS.drawCasing);

  useEffect(() => {
    if (!map || !isCasingReady || map.getSource(PREVIEW_SOURCE)) return;
    map.addSource(PREVIEW_SOURCE, { type: 'geojson', data: EMPTY });
    // Under the line's casing: the line drawn always sits over the road offered.
    map.addLayer(
      {
        id: PREVIEW_LAYER,
        type: 'line',
        source: PREVIEW_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': STUDIO_PAINT['Paint/draw-preview'],
          'line-width': DRAW_LINE_WIDTH,
          // The one dotted line in the drawing: offered, not yet drawn.
          'line-dasharray': [0, 2],
        },
      },
      LAYERS.drawCasing,
    );
  }, [map, isCasingReady]);

  return isCasingReady;
}
