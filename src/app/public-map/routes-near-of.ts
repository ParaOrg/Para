import type { WayRule } from '@/features/routes/model/departures';
import type { Hotspot, HotspotLink } from '@/features/routes/model/hotspots';
import { passesModePicks, type ModePicks } from '@/features/routes/model/mode-filter';
import type { Direction } from '@/features/routes/model/routes';
import { routesNearby, type NearbyPlace } from '@/features/routes/model/routes-nearby';

import type { RoutesNear } from './use-routes-near';

/**
 * The routes the public map offers near its point (useRoutesNear), from the published map the page
 * holds: none with no point yet. Only the modes the map is filtered to (MapFilter), so the sheet
 * never offers a route the map hides; a two-way route by `way`. The cost is the same at any zoom:
 * one point and a 400 m search (routesNearby).
 */
export function routesNearOf(
  near: RoutesNear,
  saved: { directions: readonly Direction[]; modePicks: ModePicks },
  hotspots: { hotspots: readonly Hotspot[]; links: readonly HotspotLink[] },
  way: WayRule,
): NearbyPlace<Direction>[] {
  if (!near.at) return [];
  const keep = (v: Direction) => passesModePicks(v, saved.modePicks);
  return routesNearby(near.at, hotspots.hotspots, hotspots.links, saved.directions, keep, way);
}
