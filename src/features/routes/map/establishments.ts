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
import { addAmongNames, placedAmongNames, type TierLayers } from './establishment-order';
import { EVERYDAY_PLACE_LAYOUT, isEverydayTier } from './establishment-spacing';
import { PLACE_NAME_HALO, placeNameLayout, type PlaceNameTier } from './place-name-looks';
import { isExpressionFilter } from './station-mask';

/*
 * The establishments' layers (establishment-kinds.ts): one per tier, read from the basemap's own
 * `poi` source layer, so they cost no download, and drawn where a design shows its Location
 * Labels (establishment-loader.ts). The design's own place labels give up the same places,
 * so nothing is drawn twice. A chunk of its own: none of this is in the page's opening code.
 */

const SOURCE = 'openmaptiles';
const SOURCE_LAYER = 'poi';
export const ESTABLISHMENT_LAYER_PREFIX = 'establishments-';

/** The label tier each establishment tier is drawn in (place-name-looks.ts): the malls are 2. */
const NAME_TIER: Record<EstablishmentTier, PlaceNameTier> = { 0: 2, 1: 4, 2: 4, 3: 5 };

/**
 * A tier's layer: from its zoom, the marker and its name beside it, sized by its label tier. Where
 * its name does not fit, a big place (tiers 0 and 1) keeps its marker; an everyday place gives
 * way, marker and all, and keeps room around its marker (establishment-spacing.ts).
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
      ...placeNameLayout(NAME_TIER[tier]),
      'icon-image': byKind((kind) => establishmentImageOf(kind.glyph), ''),
      'icon-allow-overlap': false,
      // The most important place in a tile's grid first (OpenMapTiles' rank: 1 is the most).
      'symbol-sort-key': ['get', 'rank'],
      'text-field': ['get', 'name'],
      ...(isEverydayTier(tier) ? EVERYDAY_PLACE_LAYOUT : { 'text-optional': true }),
    },
    paint: {
      // A name in its family's darker shade, so it reads as its marker's and stays legible.
      'text-color': byKind(
        (kind) => FAMILY_TEXT_COLOUR[kind.family],
        MAP_PAINT['Paint/basemap-landmark'],
      ),
      ...PLACE_NAME_HALO,
    },
  };
}

/** The malls' layer, and the others' from tier 1 down, as establishment-order.ts places them. */
const tierLayers = (): TierLayers => ({
  malls: establishmentLayer(0),
  others: [establishmentLayer(1), establishmentLayer(2), establishmentLayer(3)],
});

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
 * A design with its establishments drawn among its own names by their label tiers
 * (establishment-order.ts). Pure; a style without the tiles, or with place icons of its own, as
 * it is.
 */
export function withEstablishments(style: StyleSpecification): StyleSpecification {
  if (!(SOURCE in style.sources) || drawsItsOwnPlaceIcons(style.layers)) return style;
  const layers = style.layers.map(withoutEstablishments);
  return { ...style, layers: placedAmongNames(layers, tierLayers()) };
}

/**
 * The map's style as withEstablishments makes it, done to the map: its place labels' filters, and
 * the layers among the design's names, all under `ESTABLISHMENT_ANCHOR`, so under Para's own
 * labels. Nothing when the style does not want them, has no tiles, draws its own place icons, or
 * has them already.
 */
export function addEstablishmentLayers(map: MapLibreMap): void {
  if (!map.getLayer(ESTABLISHMENT_ANCHOR.id) || !map.getSource(SOURCE)) return;
  if (map.getLayer(establishmentLayer(1).id)) return;
  const { layers } = map.getStyle();
  if (drawsItsOwnPlaceIcons(layers)) return;
  // Unchecked, as the routes' are (unchecked-adds.ts); the unit checks check them.
  for (const layer of layers) {
    const given = withoutEstablishments(layer);
    if (given !== layer && 'filter' in given) {
      map.setFilter(layer.id, given.filter, { validate: false });
    }
  }
  addAmongNames(map, layers, tierLayers());
}
