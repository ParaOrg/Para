import type {
  ExpressionSpecification,
  FilterSpecification,
  GeoJSONSource,
  MapLibreMap,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';

import { addEstablishmentImage } from './establishment-images';
import { establishmentImageOf } from './establishment-kinds';
import { ESTABLISHMENT_ANCHOR } from './establishment-loader';
import { LANDMARK_LOOK, landmarkFeatures } from './landmark-kinds';
import { keepLayerUnder } from './layer-order';
import { isExpressionFilter } from './station-mask';
import { fetchMapLandmarks } from '../published/fetch-map-landmarks';

/*
 * The big places the map names from city zoom (scripts/map-landmarks/), as Apple Maps does: the
 * airport and its terminals, the malls, universities, hospitals and big parks, each as an
 * establishment's marker with its name, from the zoom its size earns it until the basemap's own
 * markers take over (landmark-kinds.ts). Part of the establishments' chunk
 * (establishment-drawing.ts), so drawn while the design shows its Location Labels and gone with
 * them. They sit under the design's town and city names, which win where both would show, and
 * over its neighbourhood names; Para's own labels and the rail station names stay over them all.
 *
 * TODO: the landmarks' names exist only on the map canvas, like the establishments'; they need a
 * text alternative for screen-reader users.
 */

/** The landmarks' source and layer. */
export const LANDMARK_SOURCE = 'map-landmarks';

/** City zoom: where the first landmarks show. */
export const LANDMARK_MIN_ZOOM = 11;

/** A layer as the map holds it, as far as finding the design's labels needs. */
interface LayerOutline {
  type: string;
  sourceLayer?: string;
  filter?: unknown;
}

/** NAIA's code in the basemap's airport names, whose label Para's own marker replaces. */
const NAIA_IATA = 'MNL';
const NOT_NAIA: ExpressionSpecification = ['!=', ['get', 'iata'], NAIA_IATA];

/** Larger than any place's area in hectares, so the zoom a place first shows at sorts first. */
const AREA_CEILING_HA = 100_000;

/**
 * Each place shows between its zooms, the one that shows sooner first where two collide (a
 * small promoted place from z11 beats a big one from z12), then the bigger; its marker full size
 * and its name always with it. A lower sort key is placed first.
 */
export const LANDMARK_LAYER: SymbolLayerSpecification = {
  id: LANDMARK_SOURCE,
  type: 'symbol',
  source: LANDMARK_SOURCE,
  minzoom: LANDMARK_MIN_ZOOM,
  filter: ['all', ['>=', ['zoom'], ['get', 'fromZoom']], ['<', ['zoom'], ['get', 'untilZoom']]],
  layout: {
    'icon-image': ['get', 'image'],
    'symbol-sort-key': ['-', ['*', ['get', 'fromZoom'], AREA_CEILING_HA], ['get', 'areaHa']],
    'text-field': ['get', 'name'],
    'text-font': ['Noto Sans Italic'],
    'text-size': 11,
    'text-anchor': 'left',
    'text-offset': [0.9, 0],
    'text-max-width': 8,
    'text-optional': false,
  },
  paint: {
    'text-color': ['get', 'nameColour'],
    'text-halo-color': MAP_PAINT['Paint/casing'],
    'text-halo-width': 1.2,
  },
};

/**
 * A design's town names: OpenMapTiles' `place` labels of the class `town` alone (Positron's and
 * Liberty's `label_town`, Fiord's `place_town`). Their neighbourhood names list `town` among the
 * classes they leave out, which this does not match.
 */
export function isTownNames(layer: LayerOutline): boolean {
  return (
    layer.type === 'symbol' &&
    layer.sourceLayer === 'place' &&
    JSON.stringify(layer.filter ?? null).includes('["==",["get","class"],"town"]')
  );
}

/** A design's airport names: OpenMapTiles' `aerodrome_label`, drawn by Para's own marker instead. */
export function isAirportNames(layer: LayerOutline): boolean {
  return layer.type === 'symbol' && layer.sourceLayer === 'aerodrome_label';
}

/** The layer the landmarks go under: the design's town names, or else the establishments' anchor. */
function landmarksUnder(map: MapLibreMap): string {
  const order = map.getLayersOrder();
  return (
    order.find((id) => isTownNames(map.getLayer(id) ?? { type: '' })) ?? ESTABLISHMENT_ANCHOR.id
  );
}

/** The ids of the design's airport-name layers. */
function airportNameIds(map: MapLibreMap): string[] {
  return map.getLayersOrder().filter((id) => {
    const layer = map.getLayer(id);
    return layer !== undefined && isAirportNames(layer);
  });
}

/** Whether a filter is one `hideNaiaName` made: the layer's own, then NAIA left out. */
function isWithoutNaia(
  filter: FilterSpecification | null | undefined,
): filter is ['all', ...(boolean | ExpressionSpecification)[]] {
  return (
    Array.isArray(filter) &&
    filter.length >= 2 &&
    filter[0] === 'all' &&
    JSON.stringify(filter[filter.length - 1]) === JSON.stringify(NOT_NAIA)
  );
}

/**
 * Takes NAIA's name off the design's airport names, so it is not named twice; every other
 * airport (Sangley's, say) keeps its label. A legacy filter, which an expression cannot join,
 * keeps its layer as it is.
 */
function hideNaiaName(map: MapLibreMap): void {
  for (const id of airportNameIds(map)) {
    const filter = map.getFilter(id) ?? undefined;
    if (isWithoutNaia(filter)) continue;
    if (filter != null && !isExpressionFilter(filter)) continue;
    map.setFilter(id, filter == null ? ['all', NOT_NAIA] : ['all', filter, NOT_NAIA]);
  }
}

/** Gives the design's airport names back their own filter, NAIA's name with them. */
function showNaiaName(map: MapLibreMap): void {
  for (const id of airportNameIds(map)) {
    const filter = map.getFilter(id) ?? undefined;
    if (!isWithoutNaia(filter)) continue;
    // Only NOT_NAIA after 'all' means the layer had no filter of its own.
    map.setFilter(id, filter.length === 2 ? null : filter[1]);
  }
}

/** The maps whose landmark file has NAIA, the one airport the design's names are cut for. */
const namesNaia = new WeakSet<MapLibreMap>();
const following = new WeakSet<MapLibreMap>();

/**
 * The landmarks' layer under the design's town names, its markers on the map first; then the file
 * read (once a page) into it, and NAIA's name taken off the design's airport names when the file
 * has it. Carried over by a design switch to the top, the layer goes back down, and the new
 * design's airport names are cut again; with a style without the anchor (Location Labels off), it
 * is taken away and the airport names are given back. A design switch carries the source over, so
 * a failed read leaves the layer empty and NAIA's basemap name shown until Location Labels are
 * switched off and on again.
 */
export function drawLandmarks(map: MapLibreMap): void {
  const hasAnchor = map.getLayersOrder().includes(ESTABLISHMENT_ANCHOR.id);
  if (hasAnchor) {
    keepLayerUnder(map, LANDMARK_SOURCE, landmarksUnder(map));
    if (namesNaia.has(map)) hideNaiaName(map);
  }
  if (hasAnchor && !map.getSource(LANDMARK_SOURCE)) {
    for (const { glyph } of Object.values(LANDMARK_LOOK))
      addEstablishmentImage(map, establishmentImageOf(glyph));
    map.addSource(LANDMARK_SOURCE, { type: 'geojson', data: landmarkFeatures([]) });
    map.addLayer(LANDMARK_LAYER, landmarksUnder(map));
    fetchMapLandmarks()
      .then(({ landmarks }) => {
        map.getSource<GeoJSONSource>(LANDMARK_SOURCE)?.setData(landmarkFeatures(landmarks));
        // The airport kind is NAIA alone (AIRPORT_NAMES in scripts/map-landmarks).
        if (!landmarks.some(({ kind }) => kind === 'airport')) return;
        namesNaia.add(map);
        if (map.getLayer(LANDMARK_SOURCE)) hideNaiaName(map);
      })
      .catch((error: unknown) => console.warn('The map could not draw its landmarks.', error));
  }
  if (following.has(map)) return;
  following.add(map);
  map.on('styledata', () => {
    if (map.getLayer(ESTABLISHMENT_ANCHOR.id) || !map.getSource(LANDMARK_SOURCE)) return;
    if (map.getLayer(LANDMARK_SOURCE)) map.removeLayer(LANDMARK_SOURCE);
    map.removeSource(LANDMARK_SOURCE);
    namesNaia.delete(map);
    showNaiaName(map);
  });
}
