import type { ExpressionSpecification, FilterSpecification, MapLibreMap } from 'maplibre-gl';

import { isExpressionFilter } from './station-mask';

/** NAIA's code in the basemap's airport names, whose label Para's own marker replaces. */
const NAIA_IATA = 'MNL';
const NOT_NAIA: ExpressionSpecification = ['!=', ['get', 'iata'], NAIA_IATA];

/** A design's airport names: OpenMapTiles' `aerodrome_label`, drawn by Para's own marker instead. */
export function isAirportNames(layer: { type: string; sourceLayer?: string }): boolean {
  return layer.type === 'symbol' && layer.sourceLayer === 'aerodrome_label';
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
export function hideNaiaName(map: MapLibreMap): void {
  for (const id of airportNameIds(map)) {
    const filter = map.getFilter(id) ?? undefined;
    if (isWithoutNaia(filter)) continue;
    if (filter != null && !isExpressionFilter(filter)) continue;
    map.setFilter(id, filter == null ? ['all', NOT_NAIA] : ['all', filter, NOT_NAIA]);
  }
}

/** Gives the design's airport names back their own filter, NAIA's name with them. */
export function showNaiaName(map: MapLibreMap): void {
  for (const id of airportNameIds(map)) {
    const filter = map.getFilter(id) ?? undefined;
    if (!isWithoutNaia(filter)) continue;
    // Only NOT_NAIA after 'all' means the layer had no filter of its own.
    map.setFilter(id, filter.length === 2 ? null : filter[1]);
  }
}
