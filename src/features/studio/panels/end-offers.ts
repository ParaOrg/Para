import type { HotspotKind } from '@/features/routes/model/hotspots';
import { foldForSearch } from '@/features/routes/model/place-search';
import type { DirectionRow } from '@/features/routes/model/routes';
import { haversine, type LngLat } from '@/shared/utils/geo';

import { boxOfChoice, endChoices, type EndChoice } from './end-choices';
import type { Place } from './places';

/**
 * The places an end of a route is picked from (the studio's Figma, E2): the closest to that end of
 * the line first, then every other. Pure, so tests/unit/places-test.mjs can hold them.
 */

/** As far from the line's end as a place still counts as near it, and how many are listed so. */
const NEAR_M = 1000;
const NEAR_COUNT = 5;

/** A place, or one terminal of a place that has several, as its row says it. */
export interface EndOffer extends EndChoice {
  kind: HotspotKind;
  /** From the line's end to the box it would stand on; null while the line has no such end. */
  metres: number | null;
  /** How many routes start, end or stop there. */
  routes: number;
}

export interface EndOffers {
  near: EndOffer[];
  others: EndOffer[];
}

interface EndOffersInput {
  places: Place[];
  /** The line's point at this end. */
  at: LngLat | undefined;
  directions: readonly DirectionRow[];
  /** The directions linked to a box, by its id. */
  linkedTo: (boxId: string) => readonly string[];
}

export function endOffers({ places, at, directions, linkedTo }: EndOffersInput): EndOffers {
  const routeOf = new Map(directions.map((v) => [v.id, v.routeId]));
  const endsAt = new Map<string, string[]>();
  for (const { route, routeId } of directions)
    for (const box of [route.headHotspotId, route.tailHotspotId])
      if (box) endsAt.set(box, [...(endsAt.get(box) ?? []), routeId]);
  const routesAt = (boxes: readonly { id: string }[]) =>
    new Set(
      boxes.flatMap(({ id }) => [
        ...(endsAt.get(id) ?? []),
        ...linkedTo(id).flatMap((directionId) => routeOf.get(directionId) ?? []),
      ]),
    ).size;

  const offers = places.flatMap((place) =>
    endChoices([place]).map((choice): EndOffer => {
      const own = place.boxes.find((box) => box.id === choice.value);
      const boxId = boxOfChoice(places, choice.value, at);
      const box = place.boxes.find((b) => b.id === boxId);
      return {
        ...choice,
        kind: (own ?? box)?.kind ?? 'hintuan',
        metres: at && box ? haversine(box.point.coordinates, at) : null,
        routes: routesAt(own ? [own] : place.boxes),
      };
    }),
  );
  const near = offers
    .filter((offer) => offer.metres !== null && offer.metres <= NEAR_M)
    .sort((a, b) => (a.metres ?? 0) - (b.metres ?? 0))
    .slice(0, NEAR_COUNT);
  return { near, others: offers.filter((offer) => !near.includes(offer)) };
}

/** The offers whose name has every word typed, accents and case aside. */
export function offersNamed(offers: readonly EndOffer[], typed: string): EndOffer[] {
  const words = foldForSearch(typed).split(' ').filter(Boolean);
  return offers.filter(({ label }) => {
    const name = foldForSearch(label);
    return words.every((word) => name.includes(word));
  });
}
