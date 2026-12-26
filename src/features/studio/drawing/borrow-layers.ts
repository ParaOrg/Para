import type { MapLibreMap } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';

export const BORROW_SRC = 'draw-borrow';
const BORROW_COLOUR = STUDIO_PAINT['Paint/draw-borrow'];
const OTHER_WAY_COLOUR = STUDIO_PAINT['Paint/draw-other-way'];

/**
 * The direction being extended, while its spot is picked: wide, so the tap has something to land
 * on, with the spot as a ringed dot. What a Keep button would leave out is grey.
 */
export function addBorrowLayers(map: MapLibreMap): void {
  map.addSource(BORROW_SRC, {
    type: 'geojson',
    data: { type: 'FeatureCollection', features: [] },
  });
  map.addLayer({
    id: 'draw-borrow-line',
    type: 'line',
    source: BORROW_SRC,
    filter: ['==', ['geometry-type'], 'LineString'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['case', ['has', 'isLeftOut'], OTHER_WAY_COLOUR, BORROW_COLOUR],
      'line-width': ['case', ['has', 'isLeftOut'], 6, 8],
    },
  });
  map.addLayer({
    id: 'draw-borrow-spot',
    type: 'circle',
    source: BORROW_SRC,
    filter: ['==', ['geometry-type'], 'Point'],
    paint: {
      'circle-radius': 5.5,
      'circle-color': MAP_PAINT['Paint/casing'],
      'circle-stroke-color': BORROW_COLOUR,
      'circle-stroke-width': 2.5,
    },
  });
}
