import type { GeoJSONSource, MapLibreMap, Source } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { LAYERS } from '@/features/routes/map/layers';

import { POINT_SRC, addPointLayers } from './draw-point-layers';
import { HANDLE_SRC, addHandleLayers } from './handle-layers';

/**
 * What the drawing paints on the map: its sources and layers, laid once
 * (useDrawLayers), with their colours; the data they show as the drawing
 * changes is useDrawRendering's (use-draw-rendering.ts), from draw-features.ts. The
 * `draw-*` ids are a contract — the suites read them — and never change.
 */

export const EMPTY = { type: 'FeatureCollection', features: [] } as const;

export const LINE_SRC = 'draw-line';
export const AREA_SRC = 'draw-area';
export const UTURN_SRC = 'draw-uturns';
export const BORROW_SRC = 'draw-borrow';
/** The wide invisible line a click finds: one of the events' layers. */
export const HIT_LAYER = 'draw-line-hit';
export const AREA_FILL_LAYER = 'draw-area-fill';

export const ROUTE_COLOUR = STUDIO_PAINT['Paint/draw-line'];
/** The line's width in pixels: its chevrons (draw-arrows.ts) are cut to it. */
export const DRAW_LINE_WIDTH = 4;

/** Whether a source the drawing looked up is a GeoJSON one it can set data on. */
export const isGeoJSON = (source: Source | undefined): source is GeoJSONSource =>
  source?.type === 'geojson';
const UTURN_COLOUR = STUDIO_PAINT['Paint/draw-uturn'];

const BORROW_COLOUR = STUDIO_PAINT['Paint/draw-borrow'];
const OTHER_WAY_COLOUR = STUDIO_PAINT['Paint/draw-other-way'];

/** The closing edge of an area is a feature in the line source with this index. */
export const CLOSING = -1;

/** The drawing's sources and layers, added once the map is there. */
export function useDrawLayers(map: MapLibreMap | null): void {
  useEffect(() => {
    if (!map || map.getSource(LINE_SRC)) return;

    map.addSource(LINE_SRC, { type: 'geojson', data: EMPTY });
    // `promoteId`: the lit point's feature state is keyed on its index (use-lit-point.ts).
    map.addSource(POINT_SRC, { type: 'geojson', data: EMPTY, promoteId: 'index' });
    map.addSource(AREA_SRC, { type: 'geojson', data: EMPTY });
    map.addSource(UTURN_SRC, { type: 'geojson', data: EMPTY });
    map.addSource(BORROW_SRC, { type: 'geojson', data: EMPTY });
    map.addSource(HANDLE_SRC, { type: 'geojson', data: EMPTY });

    // The hotspot fill sits under its own outline and under the route layers.
    map.addLayer({
      id: AREA_FILL_LAYER,
      type: 'fill',
      source: AREA_SRC,
      paint: { 'fill-color': STUDIO_PAINT['Paint/draw-outline'], 'fill-opacity': 0.18 },
    });
    // The direction being extended, while its spot is picked: wide, so the tap has something to
    // land on, with the spot as a ringed dot. What a Keep button would leave out is grey.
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
    map.addLayer({
      id: LAYERS.drawCasing,
      type: 'line',
      source: LINE_SRC,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': MAP_PAINT['Paint/casing'], 'line-width': 8, 'line-opacity': 0.9 },
    });
    // Routed and Draw stretches look the same, solid in the line's colour: the
    // only dashed line is Snap's preview (use-snap-preview.ts). A stretch the
    // router refused is told apart by the toolbar's count ("… straight",
    // draw-count.tsx), never by its look. Two layers, by their ids the suites read.
    map.addLayer({
      id: LAYERS.drawSnapped,
      type: 'line',
      source: LINE_SRC,
      filter: ['==', ['get', 'snap'], 'snapped'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ROUTE_COLOUR, 'line-width': DRAW_LINE_WIDTH },
    });
    map.addLayer({
      id: LAYERS.drawFreehand,
      type: 'line',
      source: LINE_SRC,
      filter: ['==', ['get', 'snap'], 'freehand'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': ROUTE_COLOUR, 'line-width': DRAW_LINE_WIDTH },
    });
    // Where the route turns back on itself, the doubled-back stretch overlaps
    // or runs beside the line and would be invisible. Paint it amber over it.
    map.addLayer({
      id: 'draw-uturn-stub',
      type: 'line',
      source: UTURN_SRC,
      filter: ['==', ['geometry-type'], 'LineString'],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': UTURN_COLOUR, 'line-width': 5 },
    });
    // A 4px line is far too thin to hit reliably; this invisible one is not.
    map.addLayer({
      id: HIT_LAYER,
      type: 'line',
      source: LINE_SRC,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': MAP_PAINT['Paint/hit'], 'line-width': 22, 'line-opacity': 0 },
    });
    // …and ring the control point it turns at.
    map.addLayer({
      id: 'draw-uturn-ring',
      type: 'circle',
      source: UTURN_SRC,
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-radius': 12,
        'circle-opacity': 0,
        'circle-stroke-color': UTURN_COLOUR,
        'circle-stroke-width': 3,
      },
    });
    addHandleLayers(map);
    addPointLayers(map);
  }, [map]);
}
