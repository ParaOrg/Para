import type { ExpressionSpecification, GeoJSONSource, MapLibreMap } from 'maplibre-gl';

import { MAP_COLOURS, MAP_PAINT } from '@/design-system/foundation/map-colours';
import { MAP_FONTS } from '@/features/routes/map/map-fonts';
import { PIN_SHADOW_ROOM_PX, SHAPE_ONLY } from '@/features/routes/map/round-pin';
import { LABEL_LAYOUT, LABEL_MIN_ZOOM } from '@/features/routes/map/trail-label-image';

import { pinsData, type RecordingPin } from './opened-data';
import {
  CUT_IMAGE,
  END_IMAGE,
  FLAG_IMAGE,
  HINTO_IMAGE,
  PLACE_IMAGE,
  RIDE_IMAGE,
  RIDE_LIT_IMAGE,
  START_IMAGE,
} from './recording-images';

/*
 * The pins over a recording's line, or over every one listed (On the map): the flagged stops'
 * places under the hintos, under the rides' names, under those stops, under the two ends. The map
 * places the topmost first, so what is under gives way.
 */

export const PINS_SRC = 'studio-contribution-pins';
export const HINTOS = 'studio-contribution-hintos';
export const PLACES = 'studio-contribution-places';
const RIDES = 'studio-contribution-rides';
const FLAGS = 'studio-contribution-marks';
const ENDS = 'studio-contribution-ends';
const LAYERS = [ENDS, FLAGS, RIDES, HINTOS, PLACES] as const;
/** The pins of what is along an opened recording, and its stops' names, each to be pressed. */
export const PRESSED_LAYERS: readonly string[] = [ENDS, FLAGS, HINTOS, PLACES];

/** From a ride's line up to the middle of its name, in CSS pixels. */
const RIDE_NAME_UP_PX = 26;
/** How far the cut's pill reaches back over the line's end, in CSS pixels. */
const CUT_BACK_PX = 11;

export const LONGEST_FIRST: ExpressionSpecification = ['-', ['get', 'seconds']];

export const isKind = (...kinds: RecordingPin['kind'][]): ExpressionSpecification => [
  'in',
  ['get', 'kind'],
  ['literal', kinds],
];
const named = (image: string): ExpressionSpecification => ['concat', image, ['get', 'words']];

/** Adds the pins' source and layers, empty, over everything. */
export function addPins(map: MapLibreMap): void {
  const source = PINS_SRC;
  map.addSource(source, { type: 'geojson', data: pinsData([]) });
  map.addLayer({
    id: PLACES,
    type: 'symbol',
    source,
    minzoom: LABEL_MIN_ZOOM,
    filter: ['all', isKind('flag'), ['!=', ['get', 'words'], '']],
    layout: { 'icon-image': named(PLACE_IMAGE), ...LABEL_LAYOUT },
  });
  map.addLayer({
    id: HINTOS,
    type: 'symbol',
    source,
    filter: isKind('hinto'),
    layout: {
      'icon-image': named(HINTO_IMAGE),
      'icon-padding': SHAPE_ONLY,
      // Zoomed out, where they crowd, the longest are the ones shown; the list has every one.
      'symbol-sort-key': LONGEST_FIRST,
    },
  });
  map.addLayer({
    id: RIDES,
    type: 'symbol',
    source,
    filter: isKind('ride'),
    layout: {
      'icon-image': named(RIDE_IMAGE),
      'icon-offset': [0, -RIDE_NAME_UP_PX],
      // Never under a stop flagged or an end: it gives way, and its row still says it.
      'icon-padding': SHAPE_ONLY,
    },
  });
  map.addLayer({
    id: FLAGS,
    type: 'symbol',
    source,
    filter: isKind('flag'),
    layout: {
      'icon-image': FLAG_IMAGE,
      'icon-allow-overlap': true,
      'icon-padding': SHAPE_ONLY,
    },
  });
  map.addLayer({
    id: ENDS,
    type: 'symbol',
    source,
    filter: isKind('start', 'end', 'cut'),
    layout: {
      'icon-image': ['match', ['get', 'kind'], 'start', START_IMAGE, 'cut', CUT_IMAGE, END_IMAGE],
      'icon-anchor': ['match', ['get', 'kind'], 'cut', 'left', 'center'],
      'icon-offset': [
        'match',
        ['get', 'kind'],
        'cut',
        ['literal', [-PIN_SHADOW_ROOM_PX - CUT_BACK_PX, 0]],
        ['literal', [0, 0]],
      ],
      'icon-allow-overlap': true,
      'icon-padding': SHAPE_ONLY,
      'text-field': ['get', 'words'],
      'text-font': MAP_FONTS.semiBold,
      'text-size': 12,
      'text-anchor': 'top',
      'text-offset': [0, 1.5],
      'text-optional': true,
    },
    paint: {
      'text-color': MAP_COLOURS['Map/Trail/end'],
      'text-halo-color': MAP_PAINT['Paint/casing'],
      'text-halo-width': 2,
    },
  });
}

/** Stands `pins` on the map in place of those before; their images are to be in already. */
export function setPins(map: MapLibreMap, pins: readonly RecordingPin[]): void {
  map.getSource<GeoJSONSource>(PINS_SRC)?.setData(pinsData(pins));
}

/** Rims one ride's name in the brand's colour, as its row is while pointed at. Null for none. */
export function setRideNameLit(map: MapLibreMap, piece: number | null): void {
  if (!map.getLayer(RIDES)) return;
  map.setLayoutProperty(RIDES, 'icon-image', [
    'case',
    ['==', ['get', 'piece'], piece ?? -2],
    named(RIDE_LIT_IMAGE),
    named(RIDE_IMAGE),
  ]);
}

/** Takes the pins off the map again. */
export function removePins(map: MapLibreMap): void {
  for (const id of LAYERS) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(PINS_SRC)) map.removeSource(PINS_SRC);
}
