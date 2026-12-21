import type { GeoJSONSource, MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';

import { addEstablishmentImage } from './establishment-images';
import {
  TERMINAL_FAMILY,
  TERMINAL_GLYPH,
  TERMINAL_NAME_ZOOM,
  establishmentImageOf,
} from './establishment-kinds';
import { ESTABLISHMENT_ANCHOR } from './establishment-loader';
import { FAMILY_TEXT_COLOUR } from './establishment-name-colour';
import { keepLayerUnder } from './layer-order';
import { MAP_FONTS } from './map-fonts';
import { NAMES_FROM } from './saved-hotspots-labels';
import {
  COMMUTER_TERMINAL_KINDS,
  TERMINAL_DOTS,
  TERMINAL_SOURCE,
  terminalFeatures,
} from './terminal-points';
import { fetchTerminals } from '../published/fetch-terminals';

/*
 * The jeepney, UV and bus terminals OpenStreetMap maps (.scratch/terminals), on the commuter's map:
 * a marker as an establishment's, a bus on transport's colour, smaller than Para's own terminal
 * pins and drawn under them, taking no taps. Part of the establishments' chunk
 * (establishment-drawing.ts), so drawn while the design shows its Location Labels and gone with
 * them; the file is read the first time they are drawn. A map with the studio's possible terminals
 * (terminal-dots-layer.ts) draws those instead.
 */

/**
 * Where a terminal's marker first shows: with the hotspots' names and pins, once the scale bar's
 * width covers under 500 m (NAMES_FROM). The commuter map opens farther out, on the routes alone.
 */
export const TERMINAL_MARKER_ZOOM = NAMES_FROM;

/**
 * A shade under an establishment's marker (a flat 1), so Para's own pins stay the larger. Its name
 * upright in Livvic Medium, as the hotspots' and the hintuans' are: italic is the basemap's voice.
 */
export const TERMINAL_LAYER: SymbolLayerSpecification = {
  id: TERMINAL_SOURCE,
  type: 'symbol',
  source: TERMINAL_SOURCE,
  minzoom: TERMINAL_MARKER_ZOOM,
  layout: {
    'icon-image': establishmentImageOf(TERMINAL_GLYPH),
    'icon-size': [
      'interpolate',
      ['linear'],
      ['zoom'],
      TERMINAL_MARKER_ZOOM,
      0.7,
      TERMINAL_NAME_ZOOM,
      0.85,
    ],
    'text-field': ['step', ['zoom'], '', TERMINAL_NAME_ZOOM, ['get', 'name']],
    'text-font': MAP_FONTS.medium,
    'text-size': 11,
    'text-anchor': 'left',
    'text-offset': [0.8, 0],
    'text-max-width': 8,
    'text-optional': true,
  },
  paint: {
    'text-color': FAMILY_TEXT_COLOUR[TERMINAL_FAMILY],
    'text-halo-color': MAP_PAINT['Paint/casing'],
    'text-halo-width': 1.2,
  },
};

const following = new WeakSet<MapLibreMap>();

/**
 * The file read into the layer once the map is in as far as the markers show: the public map opens
 * farther out and draws this chunk for its landmarks, and its opening asks for no terminals' file
 * (.scratch/commuter-load/report.md, fix 3).
 */
function readFromMarkerZoom(map: MapLibreMap): void {
  const handleZoom = () => {
    if (map.getZoom() < TERMINAL_MARKER_ZOOM) return;
    map.off('zoom', handleZoom);
    fetchTerminals()
      .then(({ terminals }) =>
        map
          .getSource<GeoJSONSource>(TERMINAL_SOURCE)
          ?.setData(terminalFeatures(terminals, COMMUTER_TERMINAL_KINDS)),
      )
      .catch((error: unknown) => console.warn('The map could not draw its terminals.', error));
  };
  map.on('zoom', handleZoom);
  handleZoom();
}

/**
 * The terminals' layer, at the anchor under Para's own labels, its marker on the map first; then
 * the file read (once a page) into it from the markers' zoom, unless the map draws the studio's dots. Carried over by a
 * design switch, it goes back under the anchor; with a style without the anchor (Location Labels
 * off), it is taken away. A failed read leaves it empty until the next style asks again.
 */
export function drawTerminals(map: MapLibreMap): void {
  const isWanted =
    !map.getSource(TERMINAL_DOTS.source) && map.getLayer(ESTABLISHMENT_ANCHOR.id) !== undefined;
  if (isWanted && map.getLayer(TERMINAL_SOURCE))
    keepLayerUnder(map, TERMINAL_SOURCE, ESTABLISHMENT_ANCHOR.id);
  if (isWanted && !map.getSource(TERMINAL_SOURCE)) {
    addEstablishmentImage(map, establishmentImageOf(TERMINAL_GLYPH));
    map.addSource(TERMINAL_SOURCE, {
      type: 'geojson',
      data: terminalFeatures([], COMMUTER_TERMINAL_KINDS),
    });
    map.addLayer(TERMINAL_LAYER, ESTABLISHMENT_ANCHOR.id);
    readFromMarkerZoom(map);
  }
  if (following.has(map)) return;
  following.add(map);
  map.on('styledata', () => {
    if (map.getLayer(ESTABLISHMENT_ANCHOR.id) || !map.getSource(TERMINAL_SOURCE)) return;
    if (map.getLayer(TERMINAL_SOURCE)) map.removeLayer(TERMINAL_SOURCE);
    map.removeSource(TERMINAL_SOURCE);
  });
}
