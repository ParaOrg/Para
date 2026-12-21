import type { Hotspot, HotspotLink } from './hotspot-schema';
import type { Direction } from './routes';

/**
 * Where the most routes meet: the hotspot linked to the most routes (each route counted once,
 * whichever of its directions stops there), the public map's opening place with no commuter's to
 * go by. The first in the index's order among equals; null with no hotspot linked to any route.
 */
export function busiestHotspot(
  hotspots: readonly Hotspot[],
  links: readonly HotspotLink[],
  directions: readonly Pick<Direction, 'id' | 'routeId'>[],
): Hotspot | null {
  const routeOf = new Map(directions.map((direction) => [direction.id, direction.routeId]));
  const routesAt = new Map<string, Set<string>>();
  for (const link of links) {
    const routeId = routeOf.get(link.directionId);
    if (routeId === undefined) continue;
    const routes = routesAt.get(link.hotspotId) ?? new Set<string>();
    routes.add(routeId);
    routesAt.set(link.hotspotId, routes);
  }
  let busiest: Hotspot | null = null;
  let most = 0;
  for (const hotspot of hotspots) {
    const count = routesAt.get(hotspot.id)?.size ?? 0;
    if (count > most) [busiest, most] = [hotspot, count];
  }
  return busiest;
}
