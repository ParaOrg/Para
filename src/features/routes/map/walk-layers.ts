import type {
  CircleLayerSpecification,
  LineLayerSpecification,
  MapLibreMap,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';

import { LAYERS, layerAbove } from './layers';
import { litWidth } from './line-style';
import type { LineLook } from './livery-line';
import { REST_LAYER } from './ride-rest';
import { FEET_LAYOUT, WALK_DASH, addFootImage } from './walk-foot';

/*
 * What a route opened from Routes near draws of its own (WalkToBoard): the walk as the contributor
 * page draws a walked line, dashed with a foot along it (walk-foot.ts), a ring where it is boarded,
 * and the way behind that place in a paler shade of the route's own colour. Each a look for now,
 * until the owner designs it.
 */

export const WALK_SRC = 'walk-to-board';
export const WALK_LINE = 'walk-to-board-line';
export const WALK_FEET = 'walk-to-board-feet';
export const BOARD_SRC = 'walk-to-board-end';
const BOARD_RING = 'walk-to-board-end-ring';
export const BEHIND_SRC = 'from-you-behind';
export const BEHIND_LINE = 'from-you-behind-line';
/**
 * How far a road mode's colour is taken toward white for the way behind, at most: a dark colour
 * all of it, a light one less, by how light it is, so E-Jeep's and UV Express's light greys still
 * show on a white road. A look for now, until Figma names a pale for each mode.
 */
const PALE_TOWARD_WHITE = 0.6;

const EMPTY = { type: 'FeatureCollection', features: [] } as const;

const WALK_LAYER = {
  id: WALK_LINE,
  type: 'line',
  source: WALK_SRC,
  layout: { 'line-cap': 'round', 'line-join': 'round' },
  paint: {
    'line-color': MAP_COLOURS['Map/Trail/lakad'],
    'line-width': litWidth(),
    'line-dasharray': WALK_DASH,
  },
} as const satisfies LineLayerSpecification;

const FEET_LAYER = {
  id: WALK_FEET,
  type: 'symbol',
  source: WALK_SRC,
  layout: FEET_LAYOUT,
} as const satisfies SymbolLayerSpecification;

/** The ring where the walk ends and the route is boarded: white, in the walk's colour. */
const BOARD_LAYER = {
  id: BOARD_RING,
  type: 'circle',
  source: BOARD_SRC,
  paint: {
    'circle-radius': 7,
    'circle-color': MAP_PAINT['Paint/casing'],
    'circle-stroke-width': 4,
    'circle-stroke-color': MAP_COLOURS['Map/Trail/lakad'],
  },
} as const satisfies CircleLayerSpecification;

/** The way behind, over the trip's own pale (ride-rest.ts) and under its chevrons, at its width. */
const BEHIND_LAYER = {
  id: BEHIND_LINE,
  type: 'line',
  source: BEHIND_SRC,
  layout: { 'line-cap': 'butt', 'line-join': 'round' },
  paint: {
    'line-color': MAP_COLOURS['Map/RouteLine/surface-default'],
    // The next trip's colour in its frame, as the pale under it (ride-rest.ts): no fade.
    'line-color-transition': { duration: 0, delay: 0 },
    'line-width': litWidth(),
  },
} as const satisfies LineLayerSpecification;

/**
 * The walk's sources and layers, added once, kept empty after: under the routes' rim so the line it
 * meets reads over its end, the ring over everything, and the way behind once the trip's pale is
 * there to lie over (it is, while a trip is open).
 */
export function addWalkLayers(map: MapLibreMap): void {
  addFootImage(map);
  if (!map.getSource(WALK_SRC)) {
    map.addSource(WALK_SRC, { type: 'geojson', data: EMPTY });
    map.addLayer(WALK_LAYER, LAYERS.routesCasing);
    map.addLayer(FEET_LAYER, LAYERS.routesCasing);
    map.addSource(BOARD_SRC, { type: 'geojson', data: EMPTY });
    map.addLayer(BOARD_LAYER);
  }
  if (!map.getSource(BEHIND_SRC) && map.getLayer(REST_LAYER)) {
    map.addSource(BEHIND_SRC, { type: 'geojson', data: EMPTY });
    map.addLayer(BEHIND_LAYER, layerAbove(map, REST_LAYER));
  }
}

/** The walk drawn lighter while it is the straight line, no walk along the streets found. */
export function setWalkOpacity(map: MapLibreMap, opacity: number): void {
  map.setPaintProperty(WALK_LINE, 'line-opacity', opacity);
  map.setPaintProperty(WALK_FEET, 'icon-opacity', opacity);
}

/**
 * The way behind's colour: a train's, the ferry's and the busway's own pale, and for a road mode,
 * which has none of its own (livery-line.ts), its colour taken toward white.
 */
export function behindColour(look: LineLook): string {
  const hasOwnPale = look.pale !== MAP_COLOURS['Map/RouteLine/surface-default'];
  return hasOwnPale ? look.pale : paler(look.line, PALE_TOWARD_WHITE);
}

/**
 * `hex` (#rrggbb) taken toward white: `most` (0 to 1) of the way for black, less the lighter it is,
 * none for white. Any other colour as it is, never a colour MapLibre cannot read.
 */
export function paler(hex: string, most: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  const lightness = (Math.max(...channels) + Math.min(...channels)) / 2 / 255;
  const towardWhite = most * (1 - lightness);
  const toward = channels.map((c) => Math.round(c + (255 - c) * towardWhite));
  return '#' + toward.map((c) => c.toString(16).padStart(2, '0')).join('');
}
