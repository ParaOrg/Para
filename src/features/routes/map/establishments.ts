import type {
  LayerSpecification,
  MapLibreMap,
  StyleSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl';

import { MAP_PAINT } from '@/design-system/foundation/map-colours';

import { byKind, isEstablishment } from './establishment-expressions';
import { TIER_ZOOM, establishmentImageOf, type EstablishmentTier } from './establishment-kinds';
import { ESTABLISHMENT_ANCHOR } from './establishment-loader';
import { FAMILY_TEXT_COLOUR } from './establishment-name-colour';
import { EVERYDAY_PLACE_LAYOUT, isEverydayTier } from './establishment-spacing';
import { RAIL_STOPS } from './monochrome';
import { isExpressionFilter } from './station-mask';
import { uncheckedAdds } from './unchecked-adds';

/*
 * The establishments' layers (establishment-kinds.ts): one per tier, read from the basemap's own
 * `poi` source layer, so they cost no download, and drawn where a design shows its Location
 * Labels (establishment-loader.ts). The design's own place labels give up the same places,
 * so nothing is drawn twice. A chunk of its own: none of this is in the page's opening code.
 */

const SOURCE = 'openmaptiles';
const SOURCE_LAYER = 'poi';
export const ESTABLISHMENT_LAYER_PREFIX = 'establishments-';

/**
 * In drawing order, the malls last: MapLibre places the top layer's symbols first, so where two
 * establishments meet, the lower tier's is kept. A design's rail station names go over them all
 * (isRailStopLabel), so do OpenStreetMap's terminals, and Para's own routes and hotspots go over
 * `ESTABLISHMENT_ANCHOR`: no establishment hides one of those. A design switch keeps the order: it
 * carries the pawnshops', Overture's and the terminals' layers to the top (basemap.ts'
 * styleTransform), and each goes back under its neighbour once these are added again
 * (keepLayerUnder).
 */
const TIERS: readonly EstablishmentTier[] = [3, 2, 1, 0];

/**
 * A tier's layer: from its zoom, the marker full size and its name beside it. Where its name does
 * not fit, a big place (tiers 0 and 1) keeps its marker; an everyday place gives way, marker and
 * all, and keeps room around its marker (establishment-spacing.ts).
 */
export function establishmentLayer(tier: EstablishmentTier): SymbolLayerSpecification {
  return {
    id: `${ESTABLISHMENT_LAYER_PREFIX}${tier}`,
    type: 'symbol',
    source: SOURCE,
    'source-layer': SOURCE_LAYER,
    minzoom: TIER_ZOOM[tier],
    filter: ['all', ['==', ['geometry-type'], 'Point'], ['has', 'name'], isEstablishment(tier)],
    layout: {
      'icon-image': byKind((kind) => establishmentImageOf(kind.glyph), ''),
      'icon-allow-overlap': false,
      // The most important place in a tile's grid first (OpenMapTiles' rank: 1 is the most).
      'symbol-sort-key': ['get', 'rank'],
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Italic'],
      'text-size': 11,
      'text-anchor': 'left',
      'text-offset': [0.9, 0],
      'text-max-width': 8,
      ...(isEverydayTier(tier) ? EVERYDAY_PLACE_LAYOUT : { 'text-optional': true }),
    },
    paint: {
      // A name in its family's darker shade, so it reads as its marker's and stays legible.
      'text-color': byKind(
        (kind) => FAMILY_TEXT_COLOUR[kind.family],
        MAP_PAINT['Paint/basemap-landmark'],
      ),
      'text-halo-color': MAP_PAINT['Paint/casing'],
      'text-halo-width': 1.2,
    },
  };
}

/** A design's own place label, giving up the places the establishments draw; a legacy filter as it is. */
function withoutEstablishments(layer: LayerSpecification): LayerSpecification {
  if (layer.type !== 'symbol' || layer['source-layer'] !== SOURCE_LAYER) return layer;
  if (layer.filter !== undefined && !isExpressionFilter(layer.filter)) return layer;
  return { ...layer, filter: ['all', layer.filter ?? true, ['!', isEstablishment()]] };
}

/**
 * Whether a design draws its places by icons of its own, each by its class: Coloured's ranked
 * place layers (Liberty's). It keeps them, and draws no establishments, until the owner decides
 * whether ours replace them there. Monochrome's one gray dot and Dark's none are not such icons.
 */
export function drawsItsOwnPlaceIcons(layers: readonly LayerSpecification[]): boolean {
  return layers.some(
    (layer) =>
      layer.type === 'symbol' &&
      layer['source-layer'] === SOURCE_LAYER &&
      JSON.stringify(layer.layout?.['icon-image'] ?? '').includes('class'),
  );
}

/**
 * A design's rail station names, which go over the establishments: a commuter looks for the
 * station before the mall beside it. Monochrome's are the only ones: Dark and the studio's
 * Satellite name no station, and Coloured and the studio's Terrain draw no establishments.
 */
export function isRailStopLabel(layer: LayerSpecification): boolean {
  return layer.id === RAIL_STOPS.id;
}

/**
 * A design with its establishments drawn over its own labels, and under its rail station names.
 * Pure; a style without the tiles, or with place icons of its own, as it is.
 */
export function withEstablishments(style: StyleSpecification): StyleSpecification {
  if (!(SOURCE in style.sources) || drawsItsOwnPlaceIcons(style.layers)) return style;
  const layers = style.layers.map(withoutEstablishments);
  return {
    ...style,
    layers: [
      ...layers.filter((layer) => !isRailStopLabel(layer)),
      ...TIERS.map(establishmentLayer),
      ...layers.filter(isRailStopLabel),
    ],
  };
}

/**
 * The map's style as withEstablishments makes it, done to the map: its place labels' filters, the
 * layers under `ESTABLISHMENT_ANCHOR`, so under Para's own labels, and its rail station names moved
 * over them. Nothing when the style does not want them, has no tiles, draws its own place icons,
 * or has them already.
 */
export function addEstablishmentLayers(map: MapLibreMap): void {
  const anchor = ESTABLISHMENT_ANCHOR.id;
  if (!map.getLayer(anchor) || !map.getSource(SOURCE) || map.getLayer(establishmentLayer(1).id))
    return;
  const { layers } = map.getStyle();
  if (drawsItsOwnPlaceIcons(layers)) return;
  // Unchecked, as the routes' are (unchecked-adds.ts); the unit checks check them.
  for (const layer of layers) {
    const given = withoutEstablishments(layer);
    if (given !== layer && 'filter' in given) {
      map.setFilter(layer.id, given.filter, { validate: false });
    }
  }
  const adds = uncheckedAdds(map);
  for (const tier of TIERS) adds.addLayer(establishmentLayer(tier), anchor);
  for (const layer of layers) if (isRailStopLabel(layer)) map.moveLayer(layer.id, anchor);
}
