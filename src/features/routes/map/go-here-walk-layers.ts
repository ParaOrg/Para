import type { GeoJSONSource, LineLayerSpecification, MapLibreMap } from 'maplibre-gl';

import { BASEMAP_COLOURS } from '@/design-system/foundation/basemap-colours';
import { TEXT_COLOURS } from '@/design-system/foundation/map-colours';
import type { LngLat } from '@/shared/utils/geo';

import { LAYERS } from './layers';
import type { StreetWalk } from '../geo/street-walk';

/*
 * Go here's two walks (frame 11), dashed: from the start to the hintuan where the ride is boarded
 * and from the hintuan where it is left to the place. Each follows the streets once a way along
 * them is found (go-here-street-watch.ts), and is a straight line till then. Their own source and
 * layers, never the Routes near walk's footprints (walk-layers.ts).
 */

export const GO_HERE_WALKS_SRC = 'go-here-walks';
export const GO_HERE_WALK_HALO = 'go-here-walks-halo';
export const GO_HERE_WALK_LINE = 'go-here-walks-line';

/** The line's width and its dashes, in px as frame 11 draws them: 3 wide, 2 on and 6 off. */
export const WALK_WIDTH_PX = 3;
export const WALK_DASH_PX = [2, 6] as const;
/** The halo under it: 7 wide, at 90%, so the dashes read over streets and their names. */
export const WALK_HALO_PX = 7;
const WALK_HALO_OPACITY = 0.9;

/** Where Go here's trip walks: from `start` to `boardAt`, and from `getOffAt` to `place`. */
export interface GoHereWalkEnds {
  start: LngLat;
  boardAt: LngLat;
  getOffAt: LngLat;
  place: LngLat;
}

/** Which walk a line is: the one to board, or the one from the stop to the place. */
export type GoHereWalk = 'to-board' | 'from-stop';

/** The walks found along the streets; one not there is a straight line. */
export type StreetWalks = Partial<Record<GoHereWalk, StreetWalk>>;

const LAYOUT = { 'line-cap': 'round', 'line-join': 'round' } as const;

export const WALK_HALO_LAYER = {
  id: GO_HERE_WALK_HALO,
  type: 'line',
  source: GO_HERE_WALKS_SRC,
  layout: LAYOUT,
  paint: {
    'line-color': BASEMAP_COLOURS['Map/Label/halo'],
    'line-width': WALK_HALO_PX,
    'line-opacity': WALK_HALO_OPACITY,
  },
} as const satisfies LineLayerSpecification;

/** MapLibre counts a dash in line widths, so frame 11's px are divided by the width. */
export const WALK_LINE_LAYER = {
  id: GO_HERE_WALK_LINE,
  type: 'line',
  source: GO_HERE_WALKS_SRC,
  layout: LAYOUT,
  paint: {
    'line-color': TEXT_COLOURS['text/secondary'],
    'line-width': WALK_WIDTH_PX,
    'line-dasharray': WALK_DASH_PX.map((px) => px / WALK_WIDTH_PX),
  },
} as const satisfies LineLayerSpecification;

const walkLine = (walk: GoHereWalk, line: readonly LngLat[]) => ({
  type: 'Feature' as const,
  properties: { walk },
  geometry: { type: 'LineString' as const, coordinates: line.map((point) => [...point]) },
});

/** The two walks as the source's data: one line each, along the streets where that was found. */
export function goHereWalksData(ends: GoHereWalkEnds, streetWalks: StreetWalks) {
  return {
    type: 'FeatureCollection' as const,
    features: [
      walkLine('to-board', streetWalks['to-board']?.coordinates ?? [ends.start, ends.boardAt]),
      walkLine('from-stop', streetWalks['from-stop']?.coordinates ?? [ends.getOffAt, ends.place]),
    ],
  };
}

/**
 * The walks drawn on `map`: their source and layers added the first time, under the routes' rim so
 * the ride's line reads over the walks' ends, and kept after, empty while no trip is open. A
 * basemap switch carries them over with the rest of our drawing (basemap.ts).
 */
export function drawGoHereWalks(
  map: MapLibreMap,
  ends: GoHereWalkEnds,
  streetWalks: StreetWalks,
): void {
  const data = goHereWalksData(ends, streetWalks);
  if (!map.getSource(GO_HERE_WALKS_SRC)) {
    map.addSource(GO_HERE_WALKS_SRC, { type: 'geojson', data });
    const under = map.getLayer(LAYERS.routesCasing) ? LAYERS.routesCasing : undefined;
    map.addLayer(WALK_HALO_LAYER, under);
    map.addLayer(WALK_LINE_LAYER, under);
    return;
  }
  map.getSource<GeoJSONSource>(GO_HERE_WALKS_SRC)?.setData(data);
}

/** No walks drawn: the trip closed. */
export function clearGoHereWalks(map: MapLibreMap): void {
  map
    .getSource<GeoJSONSource>(GO_HERE_WALKS_SRC)
    ?.setData({ type: 'FeatureCollection', features: [] });
}
