import type {
  ExpressionSpecification,
  FilterSpecification,
  GeoJSONSource,
  MapLibreMap,
} from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';

import { uploadsData } from './uploads-data';
import type { Contribution } from '../data/contributions-read';

/*
 * The list's recordings on the map (6a, 5455:8343): each one's line pale on its white rim, a dot
 * where it has no line, and the one whose row is pointed at drawn strong over the rest.
 */

export const UPLOADS_SRC = 'studio-contributions';
/** The pale lines and dots: what a tap finds. */
export const UPLOADS_LINE = 'studio-contributions-line';
export const UPLOADS_DOT = 'studio-contributions-dot';
const UPLOADS_CASING = 'studio-contributions-casing';
const POINTED_CASING = 'studio-contributions-pointed-casing';
const POINTED_LINE = 'studio-contributions-pointed';
const POINTED_DOT = 'studio-contributions-pointed-dot';
const LAYERS = [
  POINTED_DOT,
  POINTED_LINE,
  POINTED_CASING,
  UPLOADS_DOT,
  UPLOADS_LINE,
  UPLOADS_CASING,
] as const;

const COLOUR = MAP_COLOURS['Map/Trail/sakay'];
const RIM = MAP_PAINT['Paint/casing'];
const ROUND = { 'line-cap': 'round', 'line-join': 'round' } as const;

/** How strong a pale line is: in the list, for one an editor hid, and round an opened recording. */
const PALE = 0.5;
const HIDDEN = 0.25;
const ASIDE = 0.2;

const isLine: ExpressionSpecification = ['==', ['geometry-type'], 'LineString'];
const isDot: ExpressionSpecification = ['==', ['geometry-type'], 'Point'];
/** The kind's features but one recording's, or that one's alone; no id is ever empty. */
const allBut = (kind: ExpressionSpecification, id: string | null): FilterSpecification => [
  'all',
  kind,
  ['!=', ['get', 'id'], id ?? ''],
];
const only = (kind: ExpressionSpecification, id: string | null): FilterSpecification => [
  'all',
  kind,
  ['==', ['get', 'id'], id ?? ''],
];
const paleness = (pale: number): ExpressionSpecification => [
  'case',
  ['get', 'hidden'],
  Math.min(pale, HIDDEN),
  pale,
];

/** Adds the list's source and layers, empty, under `before`. */
export function addUploads(map: MapLibreMap, before: string | undefined): void {
  map.addSource(UPLOADS_SRC, { type: 'geojson', data: uploadsData([]) });
  const line = (id: string, filter: FilterSpecification, colour: string, width: number) =>
    map.addLayer(
      {
        id,
        type: 'line',
        source: UPLOADS_SRC,
        filter,
        layout: ROUND,
        paint: { 'line-color': colour, 'line-width': width },
      },
      before,
    );
  const dot = (id: string, filter: FilterSpecification) =>
    map.addLayer(
      {
        id,
        type: 'circle',
        source: UPLOADS_SRC,
        filter,
        paint: {
          'circle-radius': 5,
          'circle-color': COLOUR,
          'circle-stroke-color': RIM,
          'circle-stroke-width': 3,
        },
      },
      before,
    );
  line(UPLOADS_CASING, isLine, RIM, 8);
  line(UPLOADS_LINE, isLine, COLOUR, 4);
  dot(UPLOADS_DOT, isDot);
  line(POINTED_CASING, only(isLine, null), RIM, 9);
  line(POINTED_LINE, only(isLine, null), COLOUR, 5);
  dot(POINTED_DOT, only(isDot, null));
}

export function setUploads(map: MapLibreMap, contributions: readonly Contribution[]): void {
  map.getSource<GeoJSONSource>(UPLOADS_SRC)?.setData(uploadsData(contributions));
}

interface UploadsLook {
  /** The recording drawn strong: the row pointed at, or one being opened. */
  strongId: string | null;
  /** The recording its own layers draw (opened-layers.ts), so left out here. */
  drawnId: string | null;
}

/** Draws one recording strong, leaves out the one opened, and lets the rest step back round it. */
export function setUploadsLook(map: MapLibreMap, { strongId, drawnId }: UploadsLook): void {
  if (!map.getLayer(UPLOADS_LINE)) return;
  const out = drawnId ?? strongId;
  map.setFilter(UPLOADS_CASING, allBut(isLine, out));
  map.setFilter(UPLOADS_LINE, allBut(isLine, out));
  map.setFilter(UPLOADS_DOT, allBut(isDot, out));
  const strong = strongId === drawnId ? null : strongId;
  map.setFilter(POINTED_CASING, only(isLine, strong));
  map.setFilter(POINTED_LINE, only(isLine, strong));
  map.setFilter(POINTED_DOT, only(isDot, strong));
  const pale = paleness(drawnId === null ? PALE : ASIDE);
  map.setPaintProperty(UPLOADS_LINE, 'line-opacity', pale);
  map.setPaintProperty(UPLOADS_DOT, 'circle-opacity', pale);
}

/** Shows the recordings, or takes them out of sight and out of a tap's reach. */
export function showUploads(map: MapLibreMap, isShown: boolean): void {
  for (const id of LAYERS)
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', isShown ? 'visible' : 'none');
}

/** Takes the list off the map again, when the Contributors map closes. */
export function removeUploads(map: MapLibreMap): void {
  for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(UPLOADS_SRC)) map.removeSource(UPLOADS_SRC);
}
