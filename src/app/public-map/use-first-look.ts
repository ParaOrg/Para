import type { MapLibreMap } from 'maplibre-gl';
import { useEffect, useRef, type RefObject } from 'react';

import { isLocationGranted, type CommuterLocationHandle } from '@/features/locator';
import { useFacingRoutes } from '@/features/routes/map/use-facing-routes';
import type { CommuterWhere } from '@/features/routes/model/loop-tip';
import type { Direction } from '@/features/routes/model/routes';

/**
 * The public map's first look, beside its opening view (opening-view.ts): a commuter whose
 * location the browser already allows is located at once, as a tap on the locator would, so its
 * first fix brings the camera to them; and the routes at rest face the middle of Para's routes
 * from where they are (useFacingRoutes).
 *
 * And where the commuter is, as CommuterLocation tells it (the first fix, then each 50 m), kept in
 * memory only, for the tip of a loop's trip: where its timeline leaves from, chosen once as the
 * trip opens (useLoopTip). A ref, not state: a fix renders nothing, and only the trip's opening
 * reads it; the routes' way round renders only when a fix turns it.
 */
export function useFirstLook(
  map: MapLibreMap | null,
  directions: readonly Direction[],
  locator: RefObject<CommuterLocationHandle | null>,
) {
  const facing = useFacingRoutes(map, directions);
  const where = useRef<CommuterWhere | null>(null);
  const handleWhere = (at: CommuterWhere | null) => {
    where.current = at;
    facing.handleWhere(at?.at ?? null);
  };

  useEffect(() => {
    if (!map) return;
    let isCancelled = false;
    void isLocationGranted().then((isGranted) => {
      if (isGranted && !isCancelled) locator.current?.locate();
    });
    return () => {
      isCancelled = true;
    };
  }, [map, locator]);

  return { where, handleWhere };
}
