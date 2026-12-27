import type { Snap } from '@/shared/ui/sheet-gesture';
import type { LngLat } from '@/shared/utils/geo';

import { HEAD_FIRST, sharingAnEnd, type Listing, type WayRule } from '../model/departures';
import { isDrawn, directionLine, type Direction } from '../model/routes';

/*
 * The cards that stand in for one another over the map — the route list, a
 * hotspot's card, the trip opened from either — and what each does to the
 * others: the decisions, as plain functions both apps call, so the rules are
 * written once and tested (tests/unit/card-stack-test.mjs).
 */

/** Several things under one tap — routes, hotspots or both: the route list asks which. */
export function isChoosing(routes: readonly unknown[], hotspots: readonly unknown[]): boolean {
  return routes.length + hotspots.length > 1;
}

/** The list holds one route picked in search, both its ways round: its cards have a "‹ Results". */
export function isPickedRoute(list: { candidates: readonly unknown[]; listing: Listing }): boolean {
  return list.listing === 'both-ways' && list.candidates.length > 0;
}

/**
 * What a trip's ‹ goes back to: the card it was picked from, kept behind it —
 * the route list, a hotspot's card (`behind`); opened with nothing behind it,
 * its route listed with those sharing its head or its tail, its way round
 * by `way`, the list's rule, when another of them is drawn that way
 * (`fan`); else nothing, and no ‹.
 */
export function tripBack(
  trip: Direction | null,
  directions: readonly Direction[],
  behind: boolean,
  way: WayRule = HEAD_FIRST,
): 'behind' | 'fan' | null {
  if (behind) return 'behind';
  if (!trip) return null;
  const tripWay = way(trip, directions);
  const sameWay = sharingAnEnd(directions, trip).filter(
    (v) => isDrawn(v) && way(v, directions) === tripWay,
  );
  return sameWay.length > 1 ? 'fan' : null;
}

/**
 * The height the sheets share: a pick, ‹, SWITCH and Vice Versa keep it as it was. With nothing
 * open it rests where the first card does (`idle`: the public map's explore cards, open at their
 * own height or at Low), so a card a tap opens stays at the height before it; where nothing stands
 * there (the studio), at Low. A route's line tapped is the exception (heightAfterLineTap).
 */
export function sharedSnap(snap: Snap, anyOpen: boolean, idle: Snap = 'low'): Snap {
  return anyOpen ? snap : idle;
}

/**
 * Where the sheet goes when a route's line on the map is tapped: whatever card the tap brings
 * up — the route's trip, or the list where several lines meet — glides to the middle
 * (TRIP_OPENS_AT), from wherever it stood. Only a line's tap: a RouteCard, a hintuan or a
 * station keeps the height (sharedSnap), and ‹ back from the trip gives the list the height it
 * had. Null: no card came up.
 */
export function heightAfterLineTap(isTripUp: boolean, isChoosing: boolean): Snap | null {
  return isTripUp || isChoosing ? TRIP_OPENS_AT : null;
}

/**
 * Where a route's detail opens from a tap — a RouteCard in the list, or a route's line, which
 * brings the list there too (heightAfterLineTap): the middle, 45% of the map. It is not the
 * list's ⌄, which sets the list at FRAMED_SHARE, where the controls stop rising and the camera's
 * frame stays, so a card a tap opens stands a little below the controls. ‹ gives the list back at its own height; ⇅, Vice Versa and another
 * route keep the trip's.
 */
export const TRIP_OPENS_AT: Snap = 0.45;

/**
 * A trip stepped behind a place's card when its name on the map was tapped:
 * it stays there, for the card's ‹, only while that card is open and no trip
 * is — anything else opening or closing lets it go.
 */
export function tripBehindHolds(tripOpen: boolean, placeOpen: boolean): boolean {
  return placeOpen && !tripOpen;
}

/** The cards that are up: a trip, a place's card, the route list, and a trip stepped behind a place's card. */
export interface CardsUp {
  trip: boolean;
  place: boolean;
  list: boolean;
  tripBehind: boolean;
}

/** What the browser's Back does to the cards that are up. */
export type BackMove = 'trip-to-behind' | 'place-to-trip' | 'close-place' | 'close-all';

/**
 * What the browser's Back does: the ‹ of the card on show where a card is kept behind it, its ✕
 * where none is. A trip steps back to the place's card or the list behind it; a place's card, to
 * the trip it stood in front of. Never the trip's ‹ that lists its route with those sharing an
 * end: Back takes a card away and opens none, so enough Backs always leave the page. Null with no
 * card up: Back is the browser's own.
 */
export function backMove(up: CardsUp): BackMove | null {
  if (up.trip) return up.place || up.list ? 'trip-to-behind' : 'close-all';
  if (up.place) return up.tripBehind ? 'place-to-trip' : 'close-place';
  return up.list ? 'close-all' : null;
}

/**
 * A HintuanCard's Selected row let go: it stays let go only while that box is
 * still the one the card is on.
 */
export function letGoHolds(letGoId: string | null, selectedId: string | null): boolean {
  return letGoId !== null && letGoId === selectedId;
}

/** What a card frames: routes whole, or a place kept in view. */
export type Framed = { lines: readonly (readonly LngLat[])[] } | { at: LngLat } | null;

/**
 * What the card on show frames when the Overview button is pressed
 * (useOverview): an open trip, its route, or the ride picked on it from
 * a start to an end (`ride`), so the overview takes in the new start and end;
 * a place's card, the routes of the RouteCard picked on it, else the place;
 * the route list, the picked card's routes, else what it lights (`lit`);
 * nothing open, nothing. `picked` is the picked card's directions, null with
 * no card picked.
 */
export function framedBy(
  trip: Direction | null,
  ride: readonly LngLat[] | null,
  placeAt: LngLat | null,
  choosing: boolean,
  picked: readonly Direction[] | null,
  lit: readonly Direction[],
): Framed {
  const card = picked && { lines: picked.map(directionLine) };
  if (trip) return { lines: [ride ?? directionLine(trip)] };
  if (placeAt) return card ?? { at: placeAt };
  if (choosing) return card ?? { lines: lit.map(directionLine) };
  return null;
}
