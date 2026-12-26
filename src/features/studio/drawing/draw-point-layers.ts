import type { CircleLayerSpecification, ExpressionSpecification, MapLibreMap } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';

/**
 * The drawing's points. A route's are white in a dark edge (the studio's Figma, D2 and D6): as
 * large as their number needs (use-point-numbers.ts), or small dots where there are too many or
 * the map is too far out to read one; a selected one has a violet ring. A corner of a hotspot's
 * outline is a small dot rimmed in the outline's violet, filled with it and on a pale halo once
 * selected. The ring and the halo are a layer of their own, over the line and under the dots.
 */

export const POINT_SRC = 'draw-points';
/** The drawing's points: one of the events' layers. */
export const POINT_LAYER = 'draw-point-dots';
/** What is round each selected point, tapped or clicked, or added with Shift or Ctrl/⌘. */
export const SELECTED_LAYER = 'draw-point-selected';

/** A line of more points than this has small dots, and a number only on those selected. */
export const NUMBERED_POINTS = 40;
/** Further out than this the numbers of a line's points would stand on each other. */
export const NUMBERED_ZOOM = 13;

/** A numbered point's radius, its edge apart. */
const NUMBERED_RADIUS = 12;
const DOT_RADIUS = 4.5;

const IS_SELECTED: ExpressionSpecification = ['get', 'selected'];

interface PointPaint {
  dots: NonNullable<CircleLayerSpecification['paint']>;
  /** What is round a selected one. */
  selected: NonNullable<CircleLayerSpecification['paint']>;
}

const LINE_POINTS: PointPaint = {
  dots: {
    'circle-radius': [
      'step',
      ['zoom'],
      ['case', IS_SELECTED, NUMBERED_RADIUS, DOT_RADIUS],
      NUMBERED_ZOOM,
      ['case', ['get', 'isNumbered'], NUMBERED_RADIUS, DOT_RADIUS],
    ],
    'circle-stroke-width': 2,
    'circle-color': MAP_PAINT['Paint/casing'],
    'circle-stroke-color': STUDIO_PAINT['Paint/draw-point'],
  },
  selected: {
    'circle-radius': NUMBERED_RADIUS + 5,
    'circle-color': STUDIO_PAINT['Paint/draw-point-selected'],
    'circle-opacity': 1,
  },
};

const OUTLINE_INK = STUDIO_PAINT['Paint/draw-outline'];
const OUTLINE_POINTS: PointPaint = {
  dots: {
    'circle-radius': ['case', IS_SELECTED, 6, DOT_RADIUS],
    'circle-stroke-width': ['case', IS_SELECTED, 3, 2.5],
    'circle-color': ['case', IS_SELECTED, OUTLINE_INK, MAP_PAINT['Paint/casing']],
    'circle-stroke-color': ['case', IS_SELECTED, MAP_PAINT['Paint/casing'], OUTLINE_INK],
  },
  selected: {
    'circle-radius': 16,
    'circle-color': STUDIO_PAINT['Paint/draw-outline-halo'],
    'circle-opacity': 0.6,
  },
};

/** The layers, on top of whatever the map holds: the lit corner's halo, what is round the selected, the dots. */
export function addPointLayers(map: MapLibreMap): void {
  map.addLayer({
    id: 'draw-point-lit',
    type: 'circle',
    source: POINT_SRC,
    paint: {
      'circle-radius': 12,
      'circle-color': STUDIO_PAINT['Paint/draw-outline-halo'],
      'circle-opacity': ['case', ['boolean', ['feature-state', 'lit'], false], 0.6, 0],
    },
  });
  map.addLayer({
    id: SELECTED_LAYER,
    type: 'circle',
    source: POINT_SRC,
    filter: ['==', ['get', 'selected'], true],
    paint: LINE_POINTS.selected,
  });
  map.addLayer({
    id: POINT_LAYER,
    type: 'circle',
    source: POINT_SRC,
    paint: LINE_POINTS.dots,
  });
}

const DOT_PROPERTIES = [
  'circle-radius',
  'circle-stroke-width',
  'circle-color',
  'circle-stroke-color',
] as const;
const SELECTED_PROPERTIES = ['circle-radius', 'circle-color', 'circle-opacity'] as const;

/** The points as a line's, or as a hotspot's outline has its corners. */
export function paintPoints(map: MapLibreMap, isOutline: boolean): void {
  const { dots, selected } = isOutline ? OUTLINE_POINTS : LINE_POINTS;
  for (const name of DOT_PROPERTIES) map.setPaintProperty(POINT_LAYER, name, dots[name]);
  for (const name of SELECTED_PROPERTIES)
    map.setPaintProperty(SELECTED_LAYER, name, selected[name]);
}
