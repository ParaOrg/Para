import { M_PER_DEG, haversine, type LngLat } from '@/shared/utils/geo';

import { atLineEnd, nearestSplit } from './board-split';
import { boardingPlaces } from './boarding-places';
import { HEAD_FIRST, type WayRule } from './departures';
import type { Hotspot, HotspotLink } from './hotspots';
import { linesNear, nearestPlace } from './lines-near';
import type { Direction } from './routes';

/*
 * The routes a commuter can catch near a point: near them, or under the middle of the public map
 * in sight once they have moved the map, at any zoom. Worked out on the phone from the published
 * map the page already holds (ADR 0001); the point never leaves it (ADR 0004). Distances are
 * straight-line, not along streets: Para has no walking network, so a walk across a river or a
 * fence reads short.
 */

/** How far "near" reaches: about a 5-minute walk, straight-line. */
const NEARBY_RADIUS_M = 400;
/** How far the point moves before the routes are worked out again: a fix's jitter is not a move. */
const NEARBY_MOVE_M = 50;

/** A place to board, and the routes offered there: within NEARBY_RADIUS_M, or a line that is. */
export interface NearbyPlace<V extends Direction> {
  hotspot: Hotspot;
  /** The drawn directions boarded here, each route offered only at its nearest place. */
  directions: V[];
}

/**
 * The places to board within NEARBY_RADIUS_M of `at`, nearest first, each with the drawn
 * directions caught there (boardingPlaces) that `keep` keeps, the map's mode filter. A route is
 * offered once, at its nearest place to board; where both its directions board there, by the one
 * `way` has as its default, as the page's lists and idle map do (compassWay). A route flagged down
 * anywhere (stopsAnywhere) whose line passes that close is offered too, its places all further
 * off: at its nearest place to board, in order of how near its line passes (linesNear). Every
 * route near is offered. Empty when nothing is that close.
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
    .sort(byDistance);
  const offered = new Set<string>();
  const places: (NearbyPlace<V> & { distanceM: number })[] = [];
  for (const { hotspot, distanceM } of near) {
    // The routes boarded here, in the order met, each with its directions boarded here.
    const here = new Map<string, V[]>();
    for (const id of boarding.get(hotspot.id) ?? []) {
      const v = byId.get(id);
      if (v && !offered.has(v.routeId) && keep(v))
        here.set(v.routeId, [...(here.get(v.routeId) ?? []), v]);
    }
    const caught: V[] = [];
    for (const [routeId, boarded] of here) {
      const pick = boarded.find((v) => !way(v, routeOf(v))) ?? boarded[0];
      if (!pick) continue;
      offered.add(routeId);
      caught.push(pick);
    }
    if (caught.length > 0) places.push({ hotspot, directions: caught, distanceM });
  }
  for (const place of byLine(at, hotspots, boarding, directions, offered, keep, way))
    places.push(place);
  return places.sort(byDistance).map(({ hotspot, directions: caught }) => ({
    hotspot,
    directions: caught,
  }));
}

const byDistance = (
  a: { hotspot: Hotspot; distanceM: number },
  b: { hotspot: Hotspot; distanceM: number },
) => a.distanceM - b.distanceM || a.hotspot.name.localeCompare(b.hotspot.name);

/**
 * The routes `offered` leaves out that stop anywhere with a line within NEARBY_RADIUS_M of `at`
 * (linesNear): each at its nearest place to board, however far, with how near its line passes.
 * Two at the same place go together, at the nearer of their lines.
 */
function byLine<V extends Direction>(
  at: LngLat,
  hotspots: readonly Hotspot[],
  boarding: ReadonlyMap<string, readonly string[]>,
  directions: readonly V[],
  offered: Set<string>,
  keep: (v: V) => boolean,
  way: WayRule,
): (NearbyPlace<V> & { distanceM: number })[] {
  const passing = linesNear(
    at,
    directions,
    NEARBY_RADIUS_M,
    (v) => !offered.has(v.routeId) && keep(v),
  );
  if (passing.length === 0) return [];
  // The places each passing direction is boarded at: only theirs are gathered.
  const placesOf = new Map<string, string[]>(passing.map((p) => [p.direction.id, []]));
  for (const [hotspotId, ids] of boarding) for (const id of ids) placesOf.get(id)?.push(hotspotId);
  // A direction whose nearest point is where it goes is boarded only if no other way will do.
  const isAtEnd = (v: V) => {
    const split = nearestSplit(v, hotspots, at);
    return !split || atLineEnd(v, split);
  };
  const hotspotById = new Map(hotspots.map((h) => [h.id, h]));
  const routeOf = (v: V) => directions.filter((d) => d.routeId === v.routeId);
  const byPlace = new Map<string, NearbyPlace<V> & { distanceM: number }>();
  for (const { direction, distanceM } of passing.sort((a, b) => a.distanceM - b.distanceM)) {
    if (offered.has(direction.routeId)) continue;
    // Of the route's directions passing near, one not at its end, by `way` as at a place.
    const route = passing.map((p) => p.direction).filter((v) => v.routeId === direction.routeId);
    const boardable = route.filter((v) => !isAtEnd(v));
    const choices = boardable.length > 0 ? boardable : route;
    const pick = choices.find((v) => !way(v, routeOf(v))) ?? choices[0] ?? direction;
    const hotspot = nearestPlace(at, placesOf.get(pick.id) ?? [], hotspotById);
    if (!hotspot) continue;
    offered.add(direction.routeId);
    const place = byPlace.get(hotspot.id);
    if (place) place.directions.push(pick);
    else byPlace.set(hotspot.id, { hotspot, directions: [pick], distanceM });
  }
  return [...byPlace.values()];
}

/** Whether the point moved far enough to work the routes out again; location going on or off does. */
export function hasMovedEnough(from: LngLat | null, to: LngLat | null): boolean {
  return from && to ? haversine(from, to) >= NEARBY_MOVE_M : from !== to;
}
