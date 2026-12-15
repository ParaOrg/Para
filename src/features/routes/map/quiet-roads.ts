import type {
  ExpressionSpecification,
  InterpolationSpecification,
  LayerSpecification,
  LineLayerSpecification,
} from 'maplibre-gl';

import { MONOCHROME_PAINT } from '@/design-system/foundation/monochrome-colours';

/*
 * Quiet roads far out, Monochrome's (monochrome.ts): at city and district zoom only the
 * expressways, highways and main roads stand out, and the local streets are faint thin lines, so
 * Para's routes stay the strongest thing on the map. Below z14, then, the streets are thinner and
 * fainter, and so are the tertiary roads: Positron draws them white with an edge, as it draws the
 * main roads, and Metro Manila's tiles carry them by the thousand. Secondary, primary, trunk and
 * the motorways keep their full strength, and every road keeps its name. From z14 every road is
 * at full strength; a street turns white and takes its edge over z13.5 to z14, so nothing jumps.
 */

/** OpenMapTiles' local streets: Positron draws them in one layer, `highway_minor`. */
export const STREET_CLASSES = ['minor', 'service', 'track'];

/** Where a street starts to turn white and its edge comes in. */
export const STREET_TURN_ZOOM = 13.5;
/** From here every road is at full strength. */
const FULL_ZOOM = 14;

/** A zoom and the value a paint property has there. */
type Stop = [zoom: number, value: number | string | ExpressionSpecification];

/** A paint value running through `stops` as the map zooms, along `curve`. */
const byZoom = (curve: InterpolationSpecification, ...stops: Stop[]): ExpressionSpecification => [
  'interpolate',
  curve,
  ['zoom'],
  ...stops.flat(),
];
const LINEAR: InterpolationSpecification = ['linear'];

/** A street's opacity: faint far out, Positron's own 0.9 from z14. */
const STREET_OPACITY = byZoom(LINEAR, [11, 0.45], [13, 0.6], [FULL_ZOOM, 0.9]);

/**
 * A street's width. Positron's holds 1.8 px from z8 to z13, the same weight as a main road far
 * out; here it thins out below z14, and from z14 it is Positron's (2.29 px at z14, 20 at z20).
 */
const STREET_WIDTH = byZoom(
  ['exponential', 1.55],
  [11, 0.5],
  [12, 0.8],
  [13, 1.3],
  [FULL_ZOOM, 2.3],
  [20, 20],
);

/** Positron's gray far out, white from z14. */
const STREET_COLOUR = byZoom(
  LINEAR,
  [STREET_TURN_ZOOM, MONOCHROME_PAINT['Paint/basemap-street-far']],
  [FULL_ZOOM, MONOCHROME_PAINT['Paint/basemap-street']],
);

/** A street's edge comes in with its white. */
const STREET_EDGE_OPACITY = byZoom(LINEAR, [STREET_TURN_ZOOM, 0], [FULL_ZOOM, 1]);

/** By a road's class: a street's, a tertiary road's, every other road's. */
const byClass = (street: number, tertiary: number, other: number): ExpressionSpecification => [
  'match',
  ['get', 'class'],
  STREET_CLASSES,
  street,
  'tertiary',
  tertiary,
  other,
];

/** Positron's main roads: a tertiary road fades below z14, the others keep their strength. */
const MAIN_ROAD_OPACITY = byZoom(
  LINEAR,
  [11, byClass(1, 0.35, 1)],
  [13, byClass(1, 0.6, 1)],
  [FULL_ZOOM, 1],
);

/**
 * A bridge or an underpass fades with its road, or its white deck would be left as a bright
 * stub over a faded street. Firmer than the street itself, which is gray under it far out.
 */
const DECK_OPACITY = byZoom(
  LINEAR,
  [11, byClass(0.5, 0.35, 1)],
  [13, byClass(0.65, 0.6, 1)],
  [FULL_ZOOM, 1],
);

/**
 * The edge of a bridge or an underpass, drawn from z13. A street's comes in with the street's own
 * edge, over z13.5 to z14, so a bridge never reads firmer than its street; a tertiary road's
 * follows its deck (halfway from 0.6 to 1 at z13.5).
 */
const DECK_EDGE_OPACITY = byZoom(
  LINEAR,
  [11, byClass(0, 0.35, 1)],
  [13, byClass(0, 0.6, 1)],
  [STREET_TURN_ZOOM, byClass(0, 0.8, 1)],
  [FULL_ZOOM, 1],
);

const QUIET_PAINT = new Map<string, LineLayerSpecification['paint']>([
  [
    'highway_minor',
    { 'line-color': STREET_COLOUR, 'line-width': STREET_WIDTH, 'line-opacity': STREET_OPACITY },
  ],
  ['detail-street-edge', { 'line-opacity': STREET_EDGE_OPACITY }],
  ['highway_major_casing', { 'line-opacity': MAIN_ROAD_OPACITY }],
  ['highway_major_inner', { 'line-opacity': MAIN_ROAD_OPACITY }],
]);

/** Monochrome's bridges and underpasses, every level: `detail-bridge-…` and `detail-tunnel…`. */
const isDeck = (id: string): boolean =>
  id.startsWith('detail-bridge-') || id.startsWith('detail-tunnel');

/** What a layer's paint takes to be quiet, by its id; nothing for a layer that stays as it is. */
function quietPaintOf(id: string): LineLayerSpecification['paint'] {
  const named = QUIET_PAINT.get(id);
  if (named || !isDeck(id)) return named;
  return { 'line-opacity': id.endsWith('-edge') ? DECK_EDGE_OPACITY : DECK_OPACITY };
}

/** One of Monochrome's road layers made quiet far out; any other layer is left as it is. */
export function quietRoad(l: LayerSpecification): LayerSpecification {
  if (l.type !== 'line') return l;
  const quiet = quietPaintOf(l.id);
  return quiet ? { ...l, paint: { ...l.paint, ...quiet } } : l;
}
