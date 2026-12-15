import { liveryOf, ROAD_LIVERIES, type Livery } from './liveries';
import { otherBound, railBound, type Bound } from './rail-codes';
import {
  directionEndHotspots,
  directionEnds,
  isDrawn,
  isLoop,
  LOOP_WORD,
  type RouteSummary,
  type Direction,
} from './routes';
import { directionRowParts } from './row-name';
import { railwayOf, vehicleOf, type RailwayVehicle, type Vehicle } from './vehicles';

/*
 * Choosing among directions: a route's two, those under a tap grouped by where each leaves, the
 * one a tap opens, the other way round, and those sharing an end.
 */

/**
 * Which way round a list shows each route: the `back` a list holds to show `direction`, its route's
 * other directions in `all`. The public map gives its own (compass-way.ts); the editor keeps
 * HEAD_FIRST, a route as it was drawn.
 */
export type WayRule = (direction: Direction, all: readonly Direction[]) => boolean;
export const HEAD_FIRST: WayRule = (direction) => direction.reversed;

/** One route with its directions, for a sheet that lists routes, not directions. */
interface RouteGroup<V extends Direction> {
  routeId: string;
  route: RouteSummary;
  directions: V[];
}

/** Directions gathered by route, in the order their routes were first met. */
function groupByRoute<V extends Direction>(directions: readonly V[]): RouteGroup<V>[] {
  const groups = new Map<string, RouteGroup<V>>();
  for (const v of directions) {
    const g = groups.get(v.routeId) ?? { routeId: v.routeId, route: v.route, directions: [] };
    g.directions.push(v);
    groups.set(v.routeId, g);
  }
  return [...groups.values()];
}

/** One place in the chooser, and the directions shown leaving it. */
export interface Departures<V extends Direction> {
  from: string;
  /** Each row: the place it goes to and its route's via apart (directionRowParts; rowName joins). */
  directions: { v: V; to: string; via: string | null; drawn: boolean }[];
}

/**
 * The routes under a tap one way round — each its default way by `way`, or with `back` turned —
 * gathered by the place each leaves from, in the order met: S. Palay → PITX and → GMA Kamuning
 * read as S. Palay, then its two ends; turned, PITX, then S. Palay, and GMA Kamuning, then S.
 * Palay. The owner's layout. A direction still a slot is listed, marked undrawn. A loop is listed
 * whichever way round, as its own place under its name, going to its word (LOOP_WORD).
 */
export function departures<V extends Direction>(
  directions: readonly V[],
  back: boolean,
  way: WayRule = HEAD_FIRST,
): Departures<V>[] {
  return byPlace(
    groupByRoute(directions).flatMap((g) => {
      // A loop has one direction and no way back: it is listed both ways round.
      const v = g.directions.find((d) => isLoop(d) || way(d, g.directions) === back);
      return v ? [v] : [];
    }),
  );
}

/**
 * `departures`, the drawn directions only, and no place left with none: what
 * the route cards list, the owner's call: a row that opens nothing is no row.
 */
export function drawnDepartures<V extends Direction>(
  directions: readonly V[],
  back: boolean,
  way: WayRule = HEAD_FIRST,
): Departures<V>[] {
  return departures(directions, back, way)
    .map((p) => ({ ...p, directions: p.directions.filter((d) => d.drawn) }))
    .filter((p) => p.directions.length > 0);
}

/**
 * What the route list under a tap lists: `drawnDepartures`, and besides, a route with nothing
 * drawn the way round shown by its drawn direction, under the place that one leaves from. Every
 * line under the finger is a row: where SM Fairview → Cubao runs on Novaliches → Tala, whose Tala →
 * Novaliches is still a slot, the list the way round Tala → Novaliches would show holds Novaliches
 * → Tala under Novaliches (the owner's call). A route with nothing drawn either way is no row. A
 * place's card lists the way round alone (drawnDepartures).
 */
export function chooserDepartures<V extends Direction>(
  directions: readonly V[],
  back: boolean,
  way: WayRule = HEAD_FIRST,
): Departures<V>[] {
  return byPlace(
    groupByRoute(directions).flatMap((g) => {
      const onWay = (d: V) => isLoop(d) || way(d, g.directions) === back;
      const v = g.directions.find((d) => isDrawn(d) && onWay(d)) ?? g.directions.find(isDrawn);
      return v ? [v] : [];
    }),
  );
}

/** Directions, one per route, gathered by the place each leaves from, in the order met. */
function byPlace<V extends Direction>(chosen: readonly V[]): Departures<V>[] {
  const places = new Map<string, Departures<V>>();
  for (const v of chosen) {
    const { from } = directionEnds(v);
    const { to, via } = directionRowParts(v);
    // A loop is its own place, never the one a route of the same name leaves from.
    const key = (isLoop(v) ? 'loop:' : '') + from.toLowerCase();
    const place = places.get(key) ?? { from, directions: [] };
    place.directions.push({ v, to, via, drawn: isDrawn(v) });
    places.set(key, place);
  }
  return [...places.values()];
}

/**
 * Which directions a list of routes lists: the way round shown alone (drawnDepartures), or, under
 * a tap, every line, a route with none drawn that way by its other (chooserDepartures).
 */
export type Listing = 'way-round' | 'every-line';

/** The places a list of routes shows and the directions under each, by its `listing`. */
export function listedDepartures<V extends Direction>(
  directions: readonly V[],
  back: boolean,
  listing: Listing,
  way: WayRule = HEAD_FIRST,
): Departures<V>[] {
  return listing === 'every-line'
    ? chooserDepartures(directions, back, way)
    : drawnDepartures(directions, back, way);
}

/** One RouteCard: a place, and the drawn directions it lists. */
export interface RouteCardGroup<V extends Direction> extends Departures<V> {
  /** What tells the card from the others in its list, and what a pick keeps as Selected. */
  card: string;
  /** A train or ferry card's line; null for a road vehicle's RouteCard. */
  railway: RailwayVehicle | null;
  /** The card's colours: its road mode's, or its line's (liveryOf). */
  livery: Livery;
  /** What its directions ride, its badge; null for a ride the design draws none for (P2P, tricycle). */
  vehicle: Vehicle | null;
  /** A train card's bound, railBound; null on the ferry, on a road card, or when a line's table does not know an end. */
  bound: Bound | null;
}

/**
 * The cards a list shows one way round: listedDepartures, with a place's directions split into a
 * RouteCard per road mode and per train line and bound or the ferry: Tala's jeeps, its UV Express
 * and its P2P are three cards, and Cubao's LRT-2 Eastbound and Westbound two more. The cards run by
 * mode (RouteCardStackedList, 4633:19780): the jeeps, UV Express, the e-jeeps, the buses, then the
 * trains and the ferry, each mode in the order its places are met. A road card is known by its
 * place and mode, a line card by its place, line and bound.
 */
export function routeCards<V extends Direction>(
  directions: readonly V[],
  back: boolean,
  listing: Listing = 'way-round',
  way: WayRule = HEAD_FIRST,
): RouteCardGroup<V>[] {
  const cards = listedDepartures(directions, back, listing, way).flatMap((place) => {
    const byCard = new Map<string, RouteCardGroup<V>>();
    for (const d of place.directions) {
      const railway = railwayOf(d.v);
      const livery = liveryOf(d.v);
      const vehicle = vehicleOf(d.v);
      const bound = railway ? railBound(d.v) : null;
      // A ride with no badge (P2P, in UV Express's livery) stands apart from the one it shares with.
      const road = `${place.from}|${livery}${vehicle ? '' : `|${d.v.route?.mode ?? ''}`}`;
      const card = railway ? `${place.from}|${railway}|${bound ?? ''}` : road;
      const group = byCard.get(card) ?? {
        card,
        from: place.from,
        railway,
        livery,
        vehicle,
        bound,
        directions: [],
      };
      group.directions.push(d);
      byCard.set(card, group);
    }
    return [...byCard.values()];
  });
  return cards.sort((a, b) => cardRank(a) - cardRank(b)); // Stable: a mode keeps the order met.
}

/** Where a card's mode sits in its list: the road modes in ROAD_LIVERIES' order, then train, then ferry. */
function cardRank(card: { railway: RailwayVehicle | null; livery: Livery }): number {
  if (card.railway) return ROAD_LIVERIES.length + (card.railway === 'Ferry' ? 1 : 0);
  return ROAD_LIVERIES.findIndex((l) => l === card.livery);
}

/**
 * The direction a route opens with when it is picked as a whole: its default way by `way` when it
 * has a line, else the other — predictable, and ⇄ is one tap away (the owner's call). Null only
 * for a route with nothing drawn, which no tap can reach.
 */
export function directionToOpen<V extends Direction>(
  directions: readonly V[],
  way: WayRule = HEAD_FIRST,
): V | null {
  const drawn = directions.filter(isDrawn);
  return drawn.find((v) => !way(v, directions)) ?? drawn[0] ?? directions[0] ?? null;
}

/**
 * The route's other direction, for the switch on a card: drawn or not, so the
 * card can say "not mapped yet" instead of offering an empty line. Null when
 * the route has only this one.
 */
export function otherDirection<V extends Direction>(all: readonly V[], of: V): V | null {
  return all.find((v) => v.routeId === of.routeId && v.id !== of.id) ?? null;
}

/**
 * Every direction of the routes sharing an end with `of`'s — the same head or
 * the same tail — its own route's first: PLAN.md's fan, an extension being
 * "grouped by the end it shares": Tala – SM Fairview beside Tala –
 * Novaliches. A route that only starts where this one ends is not among them:
 * that is a change of jeep, not another way. An old file's route may carry no
 * ends; it then shares none. The trip's own route leads, so the card its ‹
 * lists it on leads with it and wears its colour (liveries.ts: a card wears
 * its first row's route's, so a route keeps one colour; the owner's call).
 */
export function sharingAnEnd<V extends Direction>(all: readonly V[], of: V): V[] {
  const { headHotspotId: head, tailHotspotId: tail } = of.route;
  const own = all.filter((v) => v.routeId === of.routeId);
  const shares = all.filter(
    (v) =>
      v.routeId !== of.routeId &&
      ((!!head && v.route.headHotspotId === head) || (!!tail && v.route.tailHotspotId === tail)),
  );
  return [...own, ...shares];
}

/**
 * The other routes out of where `of` starts — the "Other routes" under a trip
 * (TimelineRouteDetailCard, Figma 3778:3183): on Tala → Novaliches, Tala → SM
 * Fairview, and another route making the same trip, if there is one. One
 * direction each, drawn, leaving from the same hotspot as `of` does; its own
 * route's way back is PAPUNTA, not another route. An old file's route may
 * carry no ends; it then has none.
 */
export function otherRoutesFrom<V extends Direction>(all: readonly V[], of: V): V[] {
  const start = directionEndHotspots(of).fromHotspot;
  if (!start) return [];
  return all.filter(
    (v) => v.routeId !== of.routeId && isDrawn(v) && directionEndHotspots(v).fromHotspot === start,
  );
}

/** The way control's word where no bound names a way: what commuters call it (the owner's call). */
export const VICE_VERSA = 'Vice Versa';

/**
 * The word for the way that is showing, a list's and a trip's. On a train, the bound riders and
 * operators say (railBound; the owner's call), when one fits every direction on show; jeeps, jeeps
 * beside trains, two bounds, or the ferry, which has none, show VICE_VERSA: on a list each route
 * goes its own way round (compass-way.ts), so no "there" or "back" fits them all. Only loops
 * showing, it is LOOP_WORD. Where a tap leads is switchWord's.
 */
export function wayWord(showing: readonly Direction[]): string {
  // Loops go neither there nor back: when only loops show, the word is theirs.
  if (showing.length > 0 && showing.every(isLoop)) return LOOP_WORD;
  const bounds = new Set(showing.map(railBound));
  const [bound] = bounds;
  return bounds.size === 1 && bound ? bound : VICE_VERSA;
}

/**
 * The way a tap leads to, not the way showing: what the way control says after its name, and the
 * hintuan card's SWITCH. On a train the other bound, Southbound on a Northbound card, by
 * wayWord's one-word-fits-all rule; else VICE_VERSA.
 */
export function switchWord(showing: readonly Direction[]): string {
  const bounds = new Set(showing.map(railBound));
  const [bound] = bounds;
  return bounds.size === 1 && bound ? otherBound(bound) : VICE_VERSA;
}

/**
 * Whether the way a list is not showing has any route to turn to: the other
 * way's drawn routes, not counting loops, which are in both. What decides
 * whether a list or a trip offers a way to turn at all.
 */
export function otherWayHasRoutes<V extends Direction>(
  directions: readonly V[],
  back: boolean,
  way: WayRule = HEAD_FIRST,
): boolean {
  const twoEnded = directions.filter((v) => !isLoop(v));
  return drawnDepartures(twoEnded, !back, way).length > 0;
}
