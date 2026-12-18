import { M_PER_DEG, haversine, type LngLat } from '@/shared/utils/geo';

import { boardingPlaces } from './boarding-places';
import { HEAD_FIRST, type WayRule } from './departures';
import type { Hotspot, HotspotLink } from './hotspots';
import type { Direction } from './routes';

/*
 * The routes a commuter can catch near a point: near them, or under the public map's centre
 * circle once they have moved the map. Worked out on the phone from the published map the page
 * already holds (ADR 0001); the point never leaves it (ADR 0004). Distances are straight-line, not
 * along streets: Para has no walking network, so a walk across a river or a fence reads short.
 */

/** How far "near" reaches: about a 5-minute walk, straight-line. */
export const NEARBY_RADIUS_M = 400;
/**
 * At most this many routes are offered, nearest first: a recommendation, not a list. They lead the
 * explore cards' sheet, which does not scroll, so more would push it past the top of a phone.
 */
const NEARBY_MAX_ROUTES = 2;
/** How far the point moves before the routes are worked out again: a fix's jitter is not a move. */
const NEARBY_MOVE_M = 50;
/**
 * Further out than this the circle hides and nothing is offered: a city is no "here". Below the
 * public map's opening zoom (12.89), so a first pan from where it opens still offers routes.
 */
export const NEARBY_MIN_ZOOM = 12.5;

/** One place to board within NEARBY_RADIUS_M, and the routes offered there. */
export interface NearbyPlace<V extends Direction> {
  hotspot: Hotspot;
  /** The drawn directions boarded here, each route offered only at its nearest place. */
  directions: V[];
}

/**
 * The places to board within NEARBY_RADIUS_M of `at`, nearest first, each with the drawn
 * directions caught there (boardingPlaces) that `keep` keeps, the map's mode filter. A route is
 * offered once, at its nearest place to board, and NEARBY_MAX_ROUTES in all. Where both its
 * directions board there, the one `way` has as its default, as the page's lists and idle map do
 * (compassWay). Empty when nothing is that close.
 */
export function routesNearby<V extends Direction>(
  at: LngLat,
  hotspots: readonly Hotspot[],
  links: readonly HotspotLink[],
  directions: readonly V[],
  keep: (v: V) => boolean = () => true,
  way: WayRule = HEAD_FIRST,
): NearbyPlace<V>[] {
  const boarding = boardingPlaces(hotspots, links, directions);
  const byId = new Map(directions.map((v) => [v.id, v]));
  const routeOf = (v: V) => directions.filter((d) => d.routeId === v.routeId);
  // Two points are at least their difference in latitude apart: a hotspot too far north or south is
  // out at a glance, so a big map pays the great-circle sum only for the band round the point.
  const isInBand = (hotspot: Hotspot) =>
    Math.abs(hotspot.point.coordinates[1] - at[1]) * M_PER_DEG <= NEARBY_RADIUS_M;
  const near = hotspots
    .filter((hotspot) => isInBand(hotspot) && boarding.has(hotspot.id))
    .map((hotspot) => ({ hotspot, distanceM: haversine(at, hotspot.point.coordinates) }))
    .filter((place) => place.distanceM <= NEARBY_RADIUS_M)
    .sort((a, b) => a.distanceM - b.distanceM || a.hotspot.name.localeCompare(b.hotspot.name));
  const offered = new Set<string>();
  const places: NearbyPlace<V>[] = [];
  for (const { hotspot } of near) {
    // The routes boarded here, in the order met, each with its directions boarded here.
    const here = new Map<string, V[]>();
    for (const id of boarding.get(hotspot.id) ?? []) {
      const v = byId.get(id);
      if (v && !offered.has(v.routeId) && keep(v))
        here.set(v.routeId, [...(here.get(v.routeId) ?? []), v]);
    }
    const caught: V[] = [];
    for (const [routeId, boarded] of here) {
      if (offered.size === NEARBY_MAX_ROUTES) break;
      const pick = boarded.find((v) => !way(v, routeOf(v))) ?? boarded[0];
      if (!pick) continue;
      offered.add(routeId);
      caught.push(pick);
    }
    if (caught.length > 0) places.push({ hotspot, directions: caught });
    if (offered.size === NEARBY_MAX_ROUTES) break;
  }
  return places;
}

/** Whether the point moved far enough to work the routes out again; location going on or off does. */
export function hasMovedEnough(from: LngLat | null, to: LngLat | null): boolean {
  return from && to ? haversine(from, to) >= NEARBY_MOVE_M : from !== to;
}
