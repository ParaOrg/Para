import { haversine, lineLength, type LngLat } from '@/shared/utils/geo';

import { fromYouBoard } from './board-split';
import { boardingPlaces } from './boarding-places';
import { HEAD_FIRST, type WayRule } from './departures';
import { directionEndBoxes } from './end-boxes';
import type { Hotspot, HotspotLink } from './hotspots';
import { linesNear, nearestPlace } from './lines-near';
import { travelLine } from './ride';
import type { Direction } from './routes';
import { stopsAnywhere } from './stops-anywhere';
import { roundedWalkM } from './walk-words';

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
/** How far along the road a place still says where a ride is flagged down: about a long block. */
const NAMED_WITHIN_M = 150;

/** One way a route near goes, and where a commuter boards it. */
export interface NearWay<V extends Direction> {
  direction: V;
  /** The place its trip opens from (useFromYou): the nearest it boards at, however far. */
  board: Hotspot;
  /** The place its card names: `board`, unless the commuter flags the ride down far from it. */
  place: Hotspot | null;
  /** Straight-line metres from the point to where it is boarded (fromYouBoard). */
  distanceM: number;
  /** Metres it rides from there to where it goes; on a loop, the whole way round. */
  rideM: number;
}

/** A route near, by the ways it can be caught, nearest first: one or both of its directions. */
export interface NearRoute<V extends Direction> {
  routeId: string;
  ways: readonly [NearWay<V>, ...NearWay<V>[]];
}

/**
 * The routes `keep` keeps (the map's mode filter) that can be caught within NEARBY_RADIUS_M of
 * `at`, nearest first, each once with every way it can be caught there. A way is boarded where its
 * trip boards it (fromYouBoard): on the road for a route that stops anywhere (stopsAnywhere), at
 * its nearest place for any other, so a card and the walk it opens say one distance. A way that
 * ends where the commuter stands is boarded further back, at a place; it is left out while the
 * route's other way leaves from there. Ways as near as each other go by the one `way` has as its
 * default, as the page's lists do (compassWay). Empty when nothing is that close.
 */
export function routesNearby<V extends Direction>(
  at: LngLat,
  hotspots: readonly Hotspot[],
  links: readonly HotspotLink[],
  directions: readonly V[],
  keep: (v: V) => boolean = () => true,
  way: WayRule = HEAD_FIRST,
): NearRoute<V>[] {
  const byId = new Map(hotspots.map((h) => [h.id, h]));
  const placesOf = new Map<string, string[]>();
  for (const [hotspotId, ids] of boardingPlaces(hotspots, links, directions))
    for (const id of ids) placesOf.set(id, [...(placesOf.get(id) ?? []), hotspotId]);
  const passing = new Set(
    linesNear(at, directions, NEARBY_RADIUS_M, keep).map((near) => near.direction.id),
  );
  const byRoute = new Map<string, { near: NearWay<V>; isAtEnd: boolean }[]>();
  for (const direction of directions) {
    const board = nearestPlace(at, placesOf.get(direction.id) ?? [], byId);
    if (!board || !keep(direction)) continue;
    const boardM = haversine(at, board.point.coordinates);
    // Its line is split only where it can be near: the costly part, once per way listed.
    if (boardM > NEARBY_RADIUS_M && !passing.has(direction.id)) continue;
    const split = fromYouBoard(direction, hotspots, at, [board.id]);
    if (!split) continue;
    const distanceM = split.place ? boardM : haversine(at, split.at);
    if (distanceM > NEARBY_RADIUS_M) continue;
    const isNamed =
      split.place !== null || haversine(split.at, board.point.coordinates) <= NAMED_WITHIN_M;
    byRoute.set(direction.routeId, [
      ...(byRoute.get(direction.routeId) ?? []),
      {
        near: {
          direction,
          board,
          place: isNamed ? board : null,
          distanceM,
          rideM: rideMetres(direction, hotspots, split.ahead),
        },
        isAtEnd: split.place !== null && stopsAnywhere(direction),
      },
    ]);
  }
  const routes: NearRoute<V>[] = [];
  for (const [routeId, found] of byRoute) {
    const leaving = found.filter(({ isAtEnd }) => !isAtEnd);
    const route = directions.filter((v) => v.routeId === routeId);
    const [first, ...rest] = (leaving.length > 0 ? leaving : found)
      .map(({ near }) => near)
      .sort(
        (a, b) =>
          roundedWalkM(a.distanceM) - roundedWalkM(b.distanceM) ||
          Number(way(a.direction, route)) - Number(way(b.direction, route)),
      );
    if (first) routes.push({ routeId, ways: [first, ...rest] });
  }
  return routes.sort(
    ({ ways: [a] }, { ways: [b] }) =>
      a.distanceM - b.distanceM || a.board.name.localeCompare(b.board.name),
  );
}

/**
 * The metres of `ahead`, a direction's line from where it is boarded, as far as its end's hotspot
 * (directionEndBoxes): on its full line, whose length the index holds, so an overview's cut
 * corners never price a ride.
 */
function rideMetres(v: Direction, hotspots: readonly Hotspot[], ahead: readonly LngLat[]): number {
  const line = travelLine(v, hotspots);
  const lineM = lineLength(line);
  const toFullLine = lineM > 0 ? (v.metres ?? lineM) / lineM : 1;
  const pastEndM = lineM - directionEndBoxes(v, hotspots, line).toM; // None on a loop.
  return Math.max(0, lineLength(ahead) - pastEndM) * toFullLine;
}

/** Whether the point moved far enough to work the routes out again; location going on or off does. */
export function hasMovedEnough(from: LngLat | null, to: LngLat | null): boolean {
  return from && to ? haversine(from, to) >= NEARBY_MOVE_M : from !== to;
}
