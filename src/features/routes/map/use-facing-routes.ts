import type { ExpressionSpecification, MapLibreMap } from 'maplibre-gl';
import { useEffect, useMemo, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { routesBounds } from './framing';
import { middleOf } from './opening-view';
import { RESTING_FILTER, RESTING_LAYERS, ROUTES_LINE } from './rail-rest-layers';
import { HIT } from './saved-routes-layers';
import { NO_PLACE_BOUND, boundToward, facingDirections } from '../model/facing-bound';
import type { Direction } from '../model/routes';

/**
 * The public map's routes at rest, each drawn the one way round, toward the middle of Para's
 * routes from the commuter (facingDirections; southbound with no place), and only those taken by a
 * tap: a tap still lists every direction of the routes under it (useRouteTaps), and a lit
 * direction is drawn by the lit layers whichever way it runs. The filter is set on the resting
 * layers and the tap target, which a basemap switch carries over with them (styleTransform).
 * `handleWhere` takes each place the commuter is told at, and renders only when that turns which
 * way round the routes face.
 */
export function useFacingRoutes(map: MapLibreMap | null, directions: readonly Direction[]) {
  // Memoised: a box round every point of every line, for each render of the whole page otherwise.
  const box = useMemo(() => routesBounds(directions), [directions]);
  const centre = box && middleOf(box);
  const [at, setAt] = useState<LngLat | null>(null);
  const bound = centre ? boundToward(at, centre) : NO_PLACE_BOUND;
  // Memoised: a stable list for the effect below, which lays every resting tile out again.
  const facingIds = useMemo(
    () => facingDirections(directions, bound).map((direction) => direction.id),
    [directions, bound],
  );

  useEffect(() => {
    if (!map || !map.getLayer(ROUTES_LINE)) return;
    const facing: ExpressionSpecification = ['in', ['get', 'id'], ['literal', facingIds]];
    map.setFilter(HIT, facing);
    for (const id of RESTING_LAYERS) map.setFilter(id, ['all', RESTING_FILTER[id], facing]);
  }, [map, facingIds]);

  const handleWhere = (next: LngLat | null) => {
    if (!centre || boundToward(next, centre) !== boundToward(at, centre)) setAt(next);
  };
  return { handleWhere };
}
