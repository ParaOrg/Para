import type { HotspotRow } from '@/features/routes/model/hotspots';
import type { DirectionRow } from '@/features/routes/model/routes';
import type { LngLat } from '@/shared/utils/geo';

import { boxFor, nearestHotspot, placeOfBox, type Place } from './places';
import type { PickedEnds } from '../drawing/use-picked-ends';

/**
 * The ends a new route is guessed to have, from its line and what is picked by hand: pure, so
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

/** The boxes a new route's line is taken to start and end at, by id; '' for none. */
export interface GuessedEnds {
  start: string;
  end: string;
  /** The line is the way back of a route already there: it starts at that route's tail. */
  isWayBack: boolean;
}

/** Nothing picked by hand: both ends are guessed. */
const NOTHING_PICKED: PickedEnds = { start: null, end: null };

/**
 * A new route's two ends, read off its line in the line's own order: the box picked by hand at
 * each, else the one guessed there. When that pair of places is already a route the other way
 * round, that route is the one meant, on its own boxes: its jeeps wait where this line ends. By
 * place, not box: the way back may start at another terminal of the place the route ends at.
 */
export function guessEnds(
  places: Place[],
  hotspots: HotspotRow[],
  line: LngLat[],
  directions: DirectionRow[],
  picked: PickedEnds = NOTHING_PICKED,
): GuessedEnds {
  const start = picked.start ?? guessBox(places, hotspots, line[0]);
  // One point is no line yet: its place would be guessed as both ends.
  const end = picked.end ?? (line.length > 1 ? guessBox(places, hotspots, line.at(-1)) : '');
  if (!start || !end) return { start, end, isWayBack: false };
  // A route with no box saved at an end matches no place there.
  const placeOf = (id: string | null) => (id ? placeOfBox(places, id)?.key : undefined);
  const back = directions.find(
    (v) =>
      placeOf(v.route.headHotspotId) === placeOf(end) &&
      placeOf(v.route.tailHotspotId) === placeOf(start),
  );
  const { headHotspotId: head, tailHotspotId: tail } = back?.route ?? {};
  if (!head || !tail) return { start, end, isWayBack: false };
  return { start: picked.start ?? tail, end: picked.end ?? head, isWayBack: true };
}
