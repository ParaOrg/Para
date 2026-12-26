import type { ExpressionSpecification, GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import { STUDIO_PAINT } from '@/design-system/foundation/studio-map-colours';
import { CASING_EXTRA, litWidth } from '@/features/routes/map/line-style';
import { FEET_LAYOUT, WALK_DASH } from '@/features/routes/map/walk-foot';

import { openedData } from './opened-data';
import type { RecordingGap } from './recording-gaps';
import { ARROW_IMAGE } from './recording-images';
import type { ContributionDetail } from '../data/contributions-read';

/*
 * The opened recording's line (6b, 5455:8547), as the phone drew it: riding solid green, walking
 * dashed blue with a foot along it, on a white rim, with arrows the way it ran, and red dots where
 * the phone lost its place.
 */

export const OPENED_SRC = 'studio-contribution-opened';
const HALO = 'studio-contribution-ride-highlight';
const CASING = 'studio-contribution-casing';
const LINE = 'studio-contribution-line';
const WALK = 'studio-contribution-walk';
const FEET = 'studio-contribution-walk-feet';
const GAP_GROUND = 'studio-contribution-gap-ground';
const GAP = 'studio-contribution-gap';
export const ARROWS_LAYOUT = {
  'symbol-placement': 'line',
  'symbol-spacing': 200,
  'icon-image': ARROW_IMAGE,
  'icon-rotation-alignment': 'map',
  'icon-keep-upright': false,
} as const;
const ARROWS = 'studio-contribution-arrows';
const LAYERS = [ARROWS, FEET, GAP, GAP_GROUND, WALK, LINE, CASING, HALO] as const;

/** How far the band under a ride shows past its line, both sides together, in pixels. */
const HALO_EXTRA = 14;
/** How strong the other rides stay while one is pointed at. */
const OTHER_RIDES = 0.45;

/** Where the phone lost its place: dots, a little thinner than the line. */
const GAP_THINNER = -1;
const GAP_DASH = [0, 2];

const ROUND = { 'line-cap': 'round', 'line-join': 'round' } as const;
const isWalk: ExpressionSpecification = ['==', ['get', 'mode'], 'walk'];
const isRide: ExpressionSpecification = ['==', ['get', 'mode'], 'ride'];
const isGap: ExpressionSpecification = ['==', ['get', 'mode'], 'gap'];
const isPiece = (piece: number | null): ExpressionSpecification => [
  '==',
  ['get', 'piece'],
  piece ?? -1,
];

/** Adds the opened recording's source and layers, empty: the lines under `before`, the rest on top. */
export function addOpened(map: MapLibreMap, before: string | undefined): void {
  const source = OPENED_SRC;
  map.addSource(source, { type: 'geojson', data: openedData(null) });
  const line = (
    id: string,
    filter: ExpressionSpecification | undefined,
    paint: {
      'line-color': string;
      'line-width': ExpressionSpecification;
      'line-dasharray'?: number[];
    },
  ) =>
    map.addLayer(
      { id, type: 'line', source, layout: ROUND, paint, ...(filter && { filter }) },
      before,
    );
  line(HALO, isPiece(null), {
    'line-color': STUDIO_PAINT['Paint/recording-ride-halo'],
    'line-width': litWidth(HALO_EXTRA),
  });
  line(CASING, undefined, {
    'line-color': MAP_PAINT['Paint/casing'],
    'line-width': litWidth(CASING_EXTRA),
  });
  line(LINE, isRide, {
    'line-color': MAP_COLOURS['Map/Trail/sakay'],
    'line-width': litWidth(),
  });
  line(WALK, isWalk, {
    'line-color': MAP_COLOURS['Map/Trail/lakad'],
    'line-width': litWidth(),
    'line-dasharray': WALK_DASH,
  });
  line(GAP_GROUND, isGap, {
    'line-color': MAP_PAINT['Paint/casing'],
    'line-width': litWidth(CASING_EXTRA),
  });
  line(GAP, isGap, {
    'line-color': STUDIO_PAINT['Paint/recording-lost'],
    'line-width': litWidth(GAP_THINNER),
    'line-dasharray': GAP_DASH,
  });
  map.addLayer({ id: FEET, type: 'symbol', source, filter: isWalk, layout: FEET_LAYOUT });
  map.addLayer({
    id: ARROWS,
    type: 'symbol',
    source,
    filter: isRide,
    layout: ARROWS_LAYOUT,
  });
}

export function setOpened(
  map: MapLibreMap,
  detail: ContributionDetail | null,
  gaps: readonly RecordingGap[],
): void {
  map.getSource<GeoJSONSource>(OPENED_SRC)?.setData(openedData(detail, gaps));
}

/** Lights one ride by its trail part: a band under it, the other rides stepping back. Null for none. */
export function setRideHighlight(map: MapLibreMap, piece: number | null): void {
  if (!map.getLayer(HALO)) return;
  map.setFilter(HALO, isPiece(piece));
  const opacity: number | ExpressionSpecification =
    piece === null ? 1 : ['case', isPiece(piece), 1, OTHER_RIDES];
  map.setPaintProperty(LINE, 'line-opacity', opacity);
  map.setPaintProperty(ARROWS, 'icon-opacity', opacity);
}

/** How strong the feet along a walk stay while a part is taken of the ride. */
const LEFT_OUT_FEET = 0.45;

/** The whole line grey, for the part taken of it to stand out over. */
export function setOpenedLeftOut(map: MapLibreMap, isLeftOut: boolean): void {
  if (!map.getLayer(LINE)) return;
  const grey = STUDIO_PAINT['Paint/recording-left-out'];
  map.setPaintProperty(LINE, 'line-color', isLeftOut ? grey : MAP_COLOURS['Map/Trail/sakay']);
  map.setPaintProperty(WALK, 'line-color', isLeftOut ? grey : MAP_COLOURS['Map/Trail/lakad']);
  map.setPaintProperty(FEET, 'icon-opacity', isLeftOut ? LEFT_OUT_FEET : 1);
  map.setPaintProperty(ARROWS, 'icon-opacity', isLeftOut ? 0 : 1);
}

/** Takes the opened recording off the map again. */
export function removeOpened(map: MapLibreMap): void {
  for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(OPENED_SRC)) map.removeSource(OPENED_SRC);
}
