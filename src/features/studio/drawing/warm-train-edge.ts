import type { ExpressionSpecification, LineLayerSpecification, MapLibreMap } from 'maplibre-gl';
import { useEffect } from 'react';

import { MAP_COLOURS } from '@/design-system/foundation/map-colours';
import { WARM_PAINT } from '@/design-system/foundation/warm-colours';
import { LAYERS } from '@/features/routes/map/layers';
import { SRC } from '@/features/routes/map/saved-routes-layers';

/*
 * A train line at rest is a pale on the map (rail-rest-layers.ts), and MRT-3's pale yellow runs
 * along EDSA, a yellow main road on Warm. So on Warm each train line has an edge in the colour it is
 * lit in. It is drawn from Para's own line and not from the tiles' tracks, which run a few metres
 * beside it, go underground, fill the depots and are missing from some zooms.
 */

/**
 * Close in, a pixel and a half either side of the light rail's lines. MRT-3's gold is the palest of
 * the three and lies on yellow, so its edge is up to twice that between zooms 14 and 20. Zoomed out,
 * three quarters of a pixel, and paler (below): the trains don't outweigh the other routes.
 * Never wider than a lit line's casing, which covers it. The curve is the lines' own (line-style.ts).
 */
const EDGE_WIDTH: ExpressionSpecification = [
  'interpolate',
  ['exponential', 1.3],
  ['zoom'],
  10,
  2.7,
  13.5,
  4.1,
  15,
  ['match', ['get', 'line'], 'MRT-3', 8.31, 6.47],
  16,
  ['match', ['get', 'line'], 'MRT-3', 10, 7.4],
  18,
  ['match', ['get', 'line'], 'MRT-3', 11, 10.2],
  20,
  15,
];
const IS_TRAIN: ExpressionSpecification = ['!=', ['get', 'line'], ''];

/** Every train line but the direction being edited, whose saved line is hidden too. */
export const edgeFilter = (hiddenDirectionId?: string | null): ExpressionSpecification =>
  hiddenDirectionId ? ['all', IS_TRAIN, ['!=', ['get', 'id'], hiddenDirectionId]] : IS_TRAIN;

export const TRAIN_EDGE = {
  id: 'warm-train-edge',
  type: 'line',
  source: SRC,
  layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' },
  filter: edgeFilter(),
  paint: {
    'line-color': [
      'match',
      ['get', 'line'],
      'LRT-1',
      MAP_COLOURS['Map/Rail/LightRailWayOne/surface'],
      'LRT-2',
      MAP_COLOURS['Map/Rail/LightRailWayTwo/surface'],
      MAP_COLOURS['Map/Rail/MetroRailWayThree/surface'],
    ],
    'line-width': EDGE_WIDTH,
    'line-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.55, 15, 1],
  },
} satisfies LineLayerSpecification;

type EdgedMap = Pick<
  MapLibreMap,
  'getLayer' | 'addLayer' | 'getPaintProperty' | 'getLayoutProperty' | 'setLayoutProperty'
>;

/** Whether the map draws Warm: its land is the ground. */
const isWarm = (map: EdgedMap): boolean =>
  map.getLayer('background') !== undefined &&
  map.getPaintProperty('background', 'background-color') === WARM_PAINT['Paint/warm-land'];

/**
 * Adds the edge once the train lines are there and shows it on Warm alone. It goes under every
 * route's line and under the hotspots, so it hides neither a jeep line beside the tracks nor a
 * station's box; hotspots added later go in right under the lines, over it too.
 */
export function keepTrainEdge(map: EdgedMap, filter = edgeFilter()): void {
  const under = [LAYERS.hotspotsFill, LAYERS.routesCasing].find((id) => map.getLayer(id));
  if (!under || !map.getLayer(LAYERS.routesCasing)) return;
  if (!map.getLayer(TRAIN_EDGE.id)) map.addLayer({ ...TRAIN_EDGE, filter }, under);
  const visibility = isWarm(map) ? 'visible' : 'none';
  // Only a change is set: each one brings another 'styledata'.
  if (map.getLayoutProperty(TRAIN_EDGE.id, 'visibility') !== visibility)
    map.setLayoutProperty(TRAIN_EDGE.id, 'visibility', visibility);
}

/**
 * The train lines' edge on `map`, kept through every map style switched to, which carries the layer
 * across with the lines (basemap.ts, styleTransform).
 */
export function useWarmTrainEdge(
  map: MapLibreMap | null,
  hiddenDirectionId: string | null | undefined,
): void {
  useEffect(() => {
    if (!map) return;
    const filter = edgeFilter(hiddenDirectionId);
    if (map.getLayer(TRAIN_EDGE.id)) map.setFilter(TRAIN_EDGE.id, filter);
    const handleStyle = () => keepTrainEdge(map, filter);
    handleStyle();
    map.on('styledata', handleStyle);
    return () => {
      map.off('styledata', handleStyle);
    };
  }, [map, hiddenDirectionId]);
}
