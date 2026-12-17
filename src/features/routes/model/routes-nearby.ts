import { M_PER_DEG, haversine, type LngLat } from '@/shared/utils/geo';

import type { Hotspot, HotspotLink } from './hotspots';
import { roundedWalkM } from './landmark-goal';
import { isDrawn, isLoop, type Direction } from './routes';

/*
 * The routes a commuter can catch near a point: near them ("Near you") or under the public map's
 * centre circle ("Around here"). Worked out on the phone from the published map the page already
 * holds (ADR 0001); the point never leaves it (ADR 0004). Distances are straight-line, not along
 * streets: Para has no walking network, so a walk across a river or a fence reads short.
 */

/** How far "near" reaches: about a 5-minute walk, straight-line. */
export const NEARBY_RADIUS_M = 400;
/** With nothing within NEARBY_RADIUS_M, how many of the nearest boarding places are shown instead. */
export const NEARBY_WIDENED_COUNT = 3;
/** …but none further than this: past it, a walk is no longer a way to catch a route. */
export const NEARBY_WIDEST_M = 2000;
/** At most this many boarding places are listed, nearest first, so a busy corner stays short. */
export const NEARBY_MAX_PLACES = 6;
/** An unhurried walk, for "3 min walk". */
export const WALK_M_PER_MIN = 80;
/** How far the point moves before the routes are worked out again: a fix's jitter is not a move. */
export const NEARBY_MOVE_M = 50;
/** Further out than this the circle hides and the sheet asks to zoom in: a city is no "here". */
export const NEARBY_MIN_ZOOM = 13;

/** One place to board, the routes caught there, and how far it is. */
export interface NearbyPlace<V extends Direction> {
  hotspot: Hotspot;
  /** Straight-line metres from the point. */
  distanceM: number;
  /** The drawn directions boarded here, each listed only at its nearest place. */
  directions: V[];
}

export interface RoutesNearby<V extends Direction> {
  places: NearbyPlace<V>[];
  /** True when nothing was within NEARBY_RADIUS_M and the nearest few are shown instead. */
  isWidened: boolean;
}

/** A direction at a hotspot, and whether the hotspot is its last, where it ends. */
interface Boarding {
  directionId: string;
  isLast: boolean;
}

/** Each hotspot's directions, made once per list of links: the page holds one list per load. */
const boardingOf = new WeakMap<readonly HotspotLink[], Map<string, Boarding[]>>();

function boardingAt(links: readonly HotspotLink[]): Map<string, Boarding[]> {
  const made = boardingOf.get(links);
  if (made) return made;
  const lastOf = new Map<string, number>();
  for (const link of links) {
    lastOf.set(
      link.directionId,
      Math.max(lastOf.get(link.directionId) ?? -Infinity, link.sequence),
    );
  }
  const at = new Map<string, Boarding[]>();
  for (const link of links) {
    const here = at.get(link.hotspotId) ?? [];
    here.push({
      directionId: link.directionId,
      isLast: link.sequence === lastOf.get(link.directionId),
    });
    at.set(link.hotspotId, here);
  }
  boardingOf.set(links, at);
  return at;
}

/**
 * The places to board near `at`, nearest first, each with the drawn directions caught there; a
 * direction boarded at several is listed at the nearest alone. Those within NEARBY_RADIUS_M, at
 * most NEARBY_MAX_PLACES; with none, the NEARBY_WIDENED_COUNT nearest within NEARBY_WIDEST_M.
 * A loop has no end, so it is boarded at every place it passes.
 */
export function routesNearby<V extends Direction>(
  at: LngLat,
  hotspots: readonly Hotspot[],
  links: readonly HotspotLink[],
  directions: readonly V[],
): RoutesNearby<V> {
  const boarding = boardingAt(links);
  const byId = new Map(directions.map((v) => [v.id, v]));
  // Two points are at least their difference in latitude apart: a hotspot too far north or south is
  // out at a glance, so a big map pays the great-circle sum only for the band round the point.
  const isInBand = (hotspot: Hotspot) =>
    Math.abs(hotspot.point.coordinates[1] - at[1]) * M_PER_DEG <= NEARBY_WIDEST_M;
  const near = hotspots
    .filter((hotspot) => isInBand(hotspot) && boarding.has(hotspot.id))
    .map((hotspot) => ({ hotspot, distanceM: haversine(at, hotspot.point.coordinates) }))
    .filter((place) => place.distanceM <= NEARBY_WIDEST_M)
    .sort((a, b) => a.distanceM - b.distanceM || a.hotspot.name.localeCompare(b.hotspot.name));
  const listed = new Set<string>();
  const places: NearbyPlace<V>[] = [];
  for (const place of near) {
    const caught: V[] = [];
    for (const { directionId, isLast } of boarding.get(place.hotspot.id) ?? []) {
      const v = byId.get(directionId);
      if (!v || listed.has(v.id) || (isLast && !isLoop(v)) || !isDrawn(v)) continue;
      listed.add(v.id);
      caught.push(v);
    }
    if (caught.length > 0) places.push({ ...place, directions: caught });
  }
  const within = places.filter((place) => place.distanceM <= NEARBY_RADIUS_M);
  return within.length > 0
    ? { places: within.slice(0, NEARBY_MAX_PLACES), isWidened: false }
    : { places: places.slice(0, NEARBY_WIDENED_COUNT), isWidened: true };
}

/** Minutes on foot at WALK_M_PER_MIN, never under 1. */
export function walkMinutes(distanceM: number): number {
  return Math.max(1, Math.round(distanceM / WALK_M_PER_MIN));
}

/** "3 min walk · 220 m": the minutes, then the straight-line metres to the nearest 10. */
export function walkLabel(distanceM: number): string {
  return `${walkMinutes(distanceM)} min walk · ${roundedWalkM(distanceM)} m`;
}

/** Whether the point moved far enough to work the routes out again; location going on or off does. */
export function hasMovedEnough(from: LngLat | null, to: LngLat | null): boolean {
  return from && to ? haversine(from, to) >= NEARBY_MOVE_M : from !== to;
}
