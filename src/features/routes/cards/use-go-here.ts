import { useMemo, useState } from 'react';

import { titlesAlike, waysShown } from './option-words';
import type { GoHerePlanned } from './use-go-here-ends';
import { nearestParaPlaces } from '../model/nearest-para-places';
import { oneRideOptions, type OneRideIndex, type OneRideOption } from '../model/one-ride-options';

/** The commuter's own end in a trip's last step, "Walk to your location". */
const YOU_IN_WORDS = 'your location';

/** What Go here's list says aloud as it comes or changes: how many ways, and how far they walk. */
function waysAloud(options: readonly OneRideOption[], isWidened: boolean): string {
  if (options.length === 0) return 'No one-ride way there yet';
  const ways = options.length === 1 ? '1 way' : `${options.length} ways`;
  return isWidened ? `${ways}, walks up to 1 km` : ways;
}

/**
 * What a plan in Go here finds: the one-ride options between its two ends, whichever way round,
 * the best five first; or the Para places nearest that a ride does go to. Made afresh for each
 * plan (GoHerePlan's key), so each starts at its best five.
 */
export function useGoHere({ here, there, isSwapped, count }: GoHerePlanned, index: OneRideIndex) {
  const [isAllShown, setIsAllShown] = useState(false);
  const { directions, hotspots, links } = index;
  const from = here.at;
  // Every direction's hintuans are measured: some milliseconds, kept off each drag of the sheet.
  const { options, isWidened } = useMemo(() => {
    const map = { directions, hotspots, links };
    return isSwapped ? oneRideOptions(there.at, from, map) : oneRideOptions(from, there.at, map);
  }, [there, from, isSwapped, directions, hotspots, links]);
  const nearest = useMemo(() => {
    if (options.length > 0) return [];
    const plan = { place: there, from, isFromPlace: isSwapped };
    return nearestParaPlaces(plan, { directions, hotspots, links });
  }, [options, there, from, isSwapped, directions, hotspots, links]);
  return {
    /** The two ends as a way's trip has them (GoHereWay). */
    ends: isSwapped
      ? {
          start: there.at,
          end: from,
          endName: here.isYou ? YOU_IN_WORDS : here.name,
          isToYou: here.isYou,
        }
      : { start: from, end: there.at, endName: there.name },
    ...waysShown(options, isAllShown),
    /** Titles two ways have, shown or not: "More ways" then changes no row's words. */
    alike: titlesAlike(options),
    isWidened,
    /** With no option, the Para places nearest to the place that one ride goes to. */
    nearest,
    /** Every other plan ends in a space: a live region whose text stays the same is not read out. */
    aloud: `${waysAloud(options, isWidened)}${count % 2 === 1 ? '\u00a0' : ''}`,
    showAll: () => setIsAllShown(true),
  };
}
