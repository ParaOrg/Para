import type { GeoJSONSource, MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';

import { addEstablishmentImage } from './establishment-images';
import { establishmentImageOf } from './establishment-kinds';
import { ESTABLISHMENT_ANCHOR } from './establishment-loader';
import { townNamesOrAnchor } from './establishment-order';
import { LANDMARK_LOOK, landmarkFeatures } from './landmark-kinds';
import { keepLayerUnder } from './layer-order';
import { hideNaiaName, showNaiaName } from './naia-name';
import { PLACE_NAME_HALO, placeNameLayout } from './place-name-looks';
import { fetchMapLandmarks } from '../published/fetch-map-landmarks';

/*
 * The big places the map names from city zoom (scripts/map-landmarks/), as Apple Maps does: the
 * airport and its terminals, the malls, universities, hospitals and big parks, each as an
 * establishment's marker with its name, from the zoom its size earns it until the basemap's own
 * markers take over (landmark-kinds.ts). Part of the establishments' chunk
 * (establishment-drawing.ts), so drawn while the design shows its Location Labels and gone with
 * them. They are the label tiers' tier 2 (place-name-looks.ts), with the malls: under the design's
 * town and city names, which win where both would show, and over its district names, its main
 * road names and every other place (establishment-order.ts); Para's own labels stay over them all.
 *
 * TODO: the landmarks' names exist only on the map canvas, like the establishments'; they need a
 * text alternative for screen-reader users.
 */

/** The landmarks' source and layer. */
export const LANDMARK_SOURCE = 'map-landmarks';

/** City zoom: where the first landmarks show. */
export const LANDMARK_MIN_ZOOM = 11;

/** Larger than any place's area in hectares, so the zoom a place first shows at sorts first. */
const AREA_CEILING_HA = 100_000;

/**
 * Each place shows between its zooms, the one that shows sooner first where two collide (a
 * small promoted place from z11 beats a big one from z12), then the bigger; its marker
 * and its name always with it. A lower sort key is placed first.
 */
export const LANDMARK_LAYER: SymbolLayerSpecification = {
  id: LANDMARK_SOURCE,
  type: 'symbol',
  source: LANDMARK_SOURCE,
  minzoom: LANDMARK_MIN_ZOOM,
  filter: ['all', ['>=', ['zoom'], ['get', 'fromZoom']], ['<', ['zoom'], ['get', 'untilZoom']]],
  layout: {
    ...placeNameLayout(2),
    'icon-image': ['get', 'image'],
    'symbol-sort-key': ['-', ['*', ['get', 'fromZoom'], AREA_CEILING_HA], ['get', 'areaHa']],
    'text-field': ['get', 'name'],
    'text-optional': false,
  },
  paint: { 'text-color': ['get', 'nameColour'], ...PLACE_NAME_HALO },
};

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
    keepLayerUnder(map, LANDMARK_SOURCE, townNamesOrAnchor(map));
    if (namesNaia.has(map)) hideNaiaName(map);
  }
  if (hasAnchor && !map.getSource(LANDMARK_SOURCE)) {
    for (const { glyph } of Object.values(LANDMARK_LOOK))
      addEstablishmentImage(map, establishmentImageOf(glyph));
    map.addSource(LANDMARK_SOURCE, { type: 'geojson', data: landmarkFeatures([]) });
    map.addLayer(LANDMARK_LAYER, townNamesOrAnchor(map));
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
