import type { GeoJSONSource, MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';

import { addEstablishmentImage } from './establishment-images';
import { establishmentImageOf } from './establishment-kinds';
import { ESTABLISHMENT_ANCHOR } from './establishment-loader';
import { LANDMARK_LOOK, landmarkFeatures } from './landmark-kinds';
import { fetchMapLandmarks } from '../published/fetch-map-landmarks';

/*
 * The big places the map names from city zoom (scripts/map-landmarks/), as Apple Maps does: the
 * airport and its terminals, the malls, universities, hospitals and big parks, each as an
 * establishment's marker with its name, from the zoom its size earns it until the basemap's own
 * markers take over (landmark-kinds.ts). Part of the establishments' chunk
 * (establishment-drawing.ts), so drawn while the design shows its Location Labels and gone with
 * them. They sit under the design's town and city names, which win where both would show, and
 * over its neighbourhood names; Para's own labels and the rail station names stay over them all.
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

/**
 * Each place shows between its zooms, the bigger first where two collide, its marker full size
 * and its name always with it.
 */
export const LANDMARK_LAYER: SymbolLayerSpecification = {
  id: LANDMARK_SOURCE,
  type: 'symbol',
  source: LANDMARK_SOURCE,
  minzoom: LANDMARK_MIN_ZOOM,
  filter: ['all', ['>=', ['zoom'], ['get', 'fromZoom']], ['<', ['zoom'], ['get', 'untilZoom']]],
  layout: {
    'icon-image': ['get', 'image'],
    'symbol-sort-key': ['-', 0, ['get', 'areaHa']],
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

/** Hides the design's airport names, so NAIA is not named twice. */
function hideAirportNames(map: MapLibreMap): void {
  for (const id of map.getLayersOrder()) {
    const layer = map.getLayer(id);
    if (layer && isAirportNames(layer) && map.getLayoutProperty(id, 'visibility') !== 'none')
      map.setLayoutProperty(id, 'visibility', 'none');
  }
}

const read = new WeakSet<MapLibreMap>();
const following = new WeakSet<MapLibreMap>();

/**
 * The landmarks' layer under the design's town names, its markers on the map first; then the file
 * read (once a page) into it, and the design's airport names hidden. Carried over by a design
 * switch to the top, it goes back down, and the new design's airport names are hidden too; with a
 * style without the anchor (Location Labels off), it is taken away. A failed read leaves it empty
 * and the airport names shown until the next style asks again.
 */
export function drawLandmarks(map: MapLibreMap): void {
  const order = map.getLayersOrder();
  const anchor = order.indexOf(ESTABLISHMENT_ANCHOR.id);
  if (anchor >= 0 && order.indexOf(LANDMARK_SOURCE) > anchor) {
    map.moveLayer(LANDMARK_SOURCE, landmarksUnder(map));
    if (read.has(map)) hideAirportNames(map);
  }
  if (anchor >= 0 && !map.getSource(LANDMARK_SOURCE)) {
    for (const { glyph } of Object.values(LANDMARK_LOOK))
      addEstablishmentImage(map, establishmentImageOf(glyph));
    map.addSource(LANDMARK_SOURCE, { type: 'geojson', data: landmarkFeatures([]) });
    map.addLayer(LANDMARK_LAYER, landmarksUnder(map));
    fetchMapLandmarks()
      .then(({ landmarks }) => {
        map.getSource<GeoJSONSource>(LANDMARK_SOURCE)?.setData(landmarkFeatures(landmarks));
        read.add(map);
        if (map.getLayer(LANDMARK_SOURCE)) hideAirportNames(map);
      })
      .catch((error: unknown) => console.warn('The map could not draw its landmarks.', error));
  }
  if (following.has(map)) return;
  following.add(map);
  map.on('styledata', () => {
    if (map.getLayer(ESTABLISHMENT_ANCHOR.id) || !map.getSource(LANDMARK_SOURCE)) return;
    if (map.getLayer(LANDMARK_SOURCE)) map.removeLayer(LANDMARK_SOURCE);
    map.removeSource(LANDMARK_SOURCE);
  });
}
