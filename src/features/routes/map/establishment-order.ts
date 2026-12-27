import type { LayerSpecification, MapLibreMap, SymbolLayerSpecification } from 'maplibre-gl';

import { ESTABLISHMENT_ANCHOR } from './establishment-loader';
import { RAIL_STOPS } from './monochrome';
import { uncheckedAdds } from './unchecked-adds';

/*
 * Where the establishments' layers go among a design's own names, by the label tiers
 * (place-name-looks.ts, basemap-name-tiers.ts): MapLibre places the top layer's symbols first, so
 * the higher tier is drawn higher and keeps its name where two meet. Bottom to top:
 *   - the establishments of label tiers 4 and 5, from tier 3 up to tier 1, over Monochrome's own
 *     places and house numbers, all under the design's main road names (tier 3);
 *   - Monochrome's rail station names, over the main road, district and barangay names and under
 *     the malls (tier 2), beside the landmarks (landmark-markers.ts), under its town and city
 *     names (tier 1).
 * A design without those names has them under `ESTABLISHMENT_ANCHOR`, the order kept, and Para's
 * own labels go over the anchor either way. A design switch keeps the order: the cell layers
 * (the pawnshops, Overture's) go back under their neighbours once these are added again
 * (keepLayerUnder).
 */

/**
 * The design's main road names: Monochrome's (Positron's). Dark's (Fiord's) name every road but the
 * motorways in one layer, the side streets with the main roads, so its places go under the anchor.
 */
const MAIN_ROAD_NAMES = 'highway-name-major';

/** The establishments' layers: the malls', and the others' from establishment tier 1 down. */
export interface TierLayers {
  malls: SymbolLayerSpecification;
  others: readonly SymbolLayerSpecification[];
}

/** A layer as the map holds it, as far as finding the design's labels needs. */
interface LayerOutline {
  type: string;
  sourceLayer?: string;
  filter?: unknown;
}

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

/** The layer tier 2, the landmarks and the malls, goes under: the design's town names, or else the anchor. */
export function townNamesOrAnchor(map: MapLibreMap): string {
  const order = map.getLayersOrder();
  return (
    order.find((id) => isTownNames(map.getLayer(id) ?? { type: '' })) ?? ESTABLISHMENT_ANCHOR.id
  );
}

const isRailStops = (layer: LayerSpecification): boolean => layer.id === RAIL_STOPS.id;

/**
 * A design's own places and house numbers, its rail station names aside: Monochrome's
 * (monochrome.ts), the one design with symbols from those source layers that draws establishments.
 */
function isDesignPlace(layer: LayerSpecification): boolean {
  if (layer.type !== 'symbol' || isRailStops(layer)) return false;
  return layer['source-layer'] === 'poi' || layer['source-layer'] === 'housenumber';
}

/** `added` inserted under the layer `id`, or last when the style has none (no anchor yet). */
function insertedUnder(
  layers: readonly LayerSpecification[],
  id: string,
  added: readonly LayerSpecification[],
): LayerSpecification[] {
  const found = layers.findIndex((layer) => layer.id === id);
  const at = found < 0 ? layers.length : found;
  return [...layers.slice(0, at), ...added, ...layers.slice(at)];
}

/** `layers` with the establishments' among them, as addAmongNames lays them out on a map. Pure. */
export function placedAmongNames(
  layers: readonly LayerSpecification[],
  { malls, others }: TierLayers,
): LayerSpecification[] {
  const rest = layers.filter((layer) => !isDesignPlace(layer) && !isRailStops(layer));
  const roads = rest.some((layer) => layer.id === MAIN_ROAD_NAMES)
    ? MAIN_ROAD_NAMES
    : ESTABLISHMENT_ANCHOR.id;
  const withOthers = insertedUnder(rest, roads, [
    ...layers.filter(isDesignPlace),
    ...[...others].reverse(),
  ]);
  const towns = withOthers.find((layer) =>
    isTownNames({
      type: layer.type,
      sourceLayer: 'source-layer' in layer ? layer['source-layer'] : undefined,
      filter: 'filter' in layer ? layer.filter : undefined,
    }),
  );
  return insertedUnder(withOthers, towns?.id ?? ESTABLISHMENT_ANCHOR.id, [
    ...layers.filter(isRailStops),
    malls,
  ]);
}

/**
 * The establishments' layers added to the map among the design's names, and the design's own
 * places (`layers`, its style before them) moved there with them.
 */
export function addAmongNames(
  map: MapLibreMap,
  layers: readonly LayerSpecification[],
  { malls, others }: TierLayers,
): void {
  const order = map.getLayersOrder();
  const roads = order.includes(MAIN_ROAD_NAMES) ? MAIN_ROAD_NAMES : ESTABLISHMENT_ANCHOR.id;
  for (const layer of layers) if (isDesignPlace(layer)) map.moveLayer(layer.id, roads);
  const adds = uncheckedAdds(map);
  for (const layer of [...others].reverse()) adds.addLayer(layer, roads);
  const towns = townNamesOrAnchor(map);
  for (const layer of layers) if (isRailStops(layer)) map.moveLayer(layer.id, towns);
  adds.addLayer(malls, towns);
}
