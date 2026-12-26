import { useMemo } from 'react';

import type { WayRule } from '@/features/routes/model/departures';
import type { Hotspot, HotspotLink } from '@/features/routes/model/hotspots';
import { passesModePicks, type ModePicks } from '@/features/routes/model/mode-filter';
import type { Direction } from '@/features/routes/model/routes';
import { routesNearby, type NearRoute } from '@/features/routes/model/routes-nearby';

import type { RoutesNear } from './use-routes-near';

/**
 * The routes the public map offers near its point (useRoutesNear), from the published map the page
 * holds: none with no point yet. Only the modes the map is filtered to (MapFilter), so the sheet
 * never offers a route the map hides; `way` settles which of two ways as near goes first. Measured
 * on the overviews: a full line coming in with a trip would shift its route by a metre or two, and
 * the row it was opened from with it. Memoised: a few milliseconds each, for a page that draws
 * again as its sheets and camera move.
 */
export function useNearRoutes(
  { at }: Pick<RoutesNear, 'at'>,
  { rows, modePicks }: { rows: readonly Direction[]; modePicks: ModePicks },
  { hotspots, links }: { hotspots: readonly Hotspot[]; links: readonly HotspotLink[] },
  way: WayRule,
): readonly NearRoute<Direction>[] {
  return useMemo(() => {
    if (!at) return [];
    const keep = (v: Direction) => passesModePicks(v, modePicks);
    return routesNearby(at, hotspots, links, rows, keep, way);
  }, [at, rows, modePicks, hotspots, links, way]);
}
