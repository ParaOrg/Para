import type { DataDrivenPropertyValueSpecification, MapLibreMap } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';

/**
 * The drawing's points: a white dot rimmed in the line's colour, and, for each one selected, a
 * filled dot on a pale halo. The halo is a layer of its own, over the line and under the dots.
 */

export const POINT_SRC = 'draw-points';
/** The drawing's points: one of the events' layers. */
export const POINT_LAYER = 'draw-point-dots';
/** The halo round each selected point, tapped or clicked, or added with Shift or Ctrl/⌘. */
export const SELECTED_LAYER = 'draw-point-selected';

/** One value for a selected point, another for the rest. */
const bySelected = <T extends string | number>(
  selected: T,
  rest: T,
): DataDrivenPropertyValueSpecification<T> => ['case', ['get', 'selected'], selected, rest];

/** The dots' own colours, the line's being `ink`: a selected dot is filled with it and rimmed white. */
export const pointPaint = (ink: string) => ({
  'circle-color': bySelected(ink, MAP_PAINT['Paint/casing']),
  'circle-stroke-color': bySelected(MAP_PAINT['Paint/casing'], ink),
});

/** The layers, on top of whatever the map holds: the lit point's halo, the selected ones', the dots. */
export function addPointLayers(map: MapLibreMap): void {
  map.addLayer({
    id: 'draw-point-lit',
    type: 'circle',
    source: POINT_SRC,
    paint: {
      'circle-radius': 12,
      'circle-color': STUDIO_PAINT['Paint/draw-line-halo'],
      'circle-opacity': ['case', ['boolean', ['feature-state', 'lit'], false], 0.6, 0],
    },
  });
  map.addLayer({
    id: SELECTED_LAYER,
    type: 'circle',
    source: POINT_SRC,
    filter: ['==', ['get', 'selected'], true],
    paint: {
      'circle-radius': 16,
      'circle-color': STUDIO_PAINT['Paint/draw-line-halo'],
      'circle-opacity': 0.6,
    },
  });
  map.addLayer({
    id: POINT_LAYER,
    type: 'circle',
    source: POINT_SRC,
    paint: {
      'circle-radius': bySelected(6, 4.5),
      'circle-stroke-width': bySelected(3, 2.5),
      ...pointPaint(STUDIO_PAINT['Paint/draw-line']),
    },
  });
}
