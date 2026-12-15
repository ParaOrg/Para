import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { boxFor, nearestHotspot, placeOfBox, type Place } from './places';

/**
 * The save panel's first guess at a new route's ends, from its line: pure, so
 * tests/unit/places-test.mjs can hold it.
 */

/**
 * The box a line end is guessed to stand at: the nearest box, then that box's
 * place, then that place's box nearest the end (boxFor); '' when there is none.
 */
export function guessBox(places: Place[], hotspots: HotspotRow[], to: LngLat | undefined): string {
  const place = placeOfBox(places, nearestHotspot(hotspots, to));
  return place ? boxFor(place, to) : '';
}

/**
 * A new route's two ends, [head, tail], guessed from its line. The guess reads
 * the line's own order: it starts at the head. A return trip starts at the
 * tail, so when the guessed pair of places is already a route the other way
 * round, that route is the one meant, on its own boxes — the head is where its
 * jeeps wait. By place, not box: the way back may start at another terminal of
 * the place the route ends at.
 */
export function guessEnds(
  places: Place[],
  hotspots: HotspotRow[],
  line: LngLat[],
  directions: DirectionRow[],
): [string, string] {
  const h = guessBox(places, hotspots, line[0]);
  const t = guessBox(places, hotspots, line[line.length - 1]);
  if (!h || !t) return [h, t];
  // A route with no box saved at an end matches no place there.
  const placeOf = (id: string | null) => (id ? placeOfBox(places, id)?.key : undefined);
  const back = directions.find(
    (v) =>
      placeOf(v.route.headHotspotId) === placeOf(t) &&
      placeOf(v.route.tailHotspotId) === placeOf(h),
  );
  const backHead = back?.route.headHotspotId;
  const backTail = back?.route.tailHotspotId;
  return backHead && backTail ? [backHead, backTail] : [h, t];
}
