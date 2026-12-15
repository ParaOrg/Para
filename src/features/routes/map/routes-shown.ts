import type { LngLat } from '@/shared/utils/geo';

import { listedDepartures, type Listing } from '../model/departures';
import { isDrawn, type Direction } from '../model/routes';

/*
 * What the saved directions show and light, worked out from what the sheet
 * and the cards hold. Pure; useSavedRoutes memoises each.
 */

/**
 * What is shown: what a hotspot's card shows, while one is open — else the
 * routes the list holds, every direction it shows: the way round it is
 * showing them from `near` (compass-way.ts), and with `every-line`, a
 * route with none drawn that way by its other (chooserDepartures).
 *
 * The card first: a place opened from a trip's end keeps the list the trip
 * came from behind both, for ‹ (openPlace, keepList), and the hidden list
 * must not decide what is lit over the place's card. `cardShows` is null with
 * no card open (HintuanCard's onShown), so a card that shows no route still
 * lights none of the list's.
 */
export function showingOf<T extends Direction>(
  candidates: readonly T[],
  back: boolean,
  listing: Listing,
  directions: readonly T[],
  cardShows: readonly string[] | null,
  near: LngLat | null,
): T[] {
  if (cardShows) return directions.filter((v) => cardShows.includes(v.id) && isDrawn(v));
  const listed = new Set(
    listedDepartures(candidates, back, listing, near).flatMap((p) =>
      p.directions.map((d) => d.v.id),
    ),
  );
  return candidates.filter((v) => listed.has(v.id));
}

/**
 * What is lit: the chosen direction alone; or the Selected card's; or, with
 * none picked, everything shown.
 */
export function litOf<T extends Direction>(
  selectedId: string | null,
  highlightIds: readonly string[] | null,
  directions: readonly T[],
  showing: T[],
): T[] {
  return selectedId
    ? directions.filter((v) => v.id === selectedId && isDrawn(v))
    : highlightIds
      ? directions.filter((v) => highlightIds.includes(v.id) && isDrawn(v))
      : showing;
}

/**
 * What a tap where directions overlap keeps to: what is lit — but with a card
 * picked, everything shown, so the taps (use-route-taps.ts) keep to the way round
 * the list shows.
 */
export function shownOf(
  selectedId: string | null,
  lit: readonly string[],
  showing: readonly Direction[],
): readonly string[] {
  return selectedId || showing.length === 0 ? lit : showing.map((v) => v.id);
}

/**
 * `next`, or `was` when the two hold the very same things in the same order:
 * what is lit kept one array while it is unchanged (useSavedRoutes'
 * litDirections and lit). Every full line read makes a new list of
 * directions, and litOf makes a new array of the same ones lit: a list's (its
 * rows keep the directions as they were tapped) at each of its lines, a
 * trip's at any other direction's. The chevrons, which start afresh with a
 * new list of lit rides, would jump back to the start of their lines, and the
 * rides, their ends and their names would be worked out again. Compared by
 * identity, never by content: a lit direction whose own line arrives is a new
 * object, and makes a new array, as its chevrons must then follow the new
 * line.
 */
export function steady<A extends readonly unknown[]>(was: A, next: A): A {
  if (was === next) return was;
  return was.length === next.length && was.every((x, i) => x === next[i]) ? was : next;
}
