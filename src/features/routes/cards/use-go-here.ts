import { useMemo, useState } from 'react';

import type { LngLat } from '@/shared/utils/geo';

import { titlesAlike, waysShown } from './option-words';
import type { PlanEnd } from '../model/nearest-para-places';
import { nearestParaPlaces } from '../model/nearest-para-places';
import { oneRideOptions, type OneRideIndex, type OneRideOption } from '../model/one-ride-options';

/** The commuter's end of the plan, as the box calls it. */
const YOU = 'Your location';

/** And as its trip's last step does, "Walk to your location". */
const YOU_IN_WORDS = 'your location';

/** What Go here's list says aloud as it comes or changes: how many ways, and how far they walk. */
function waysAloud(options: readonly OneRideOption[], isWidened: boolean): string {
  if (options.length === 0) return 'No one-ride way there yet';
  const ways = options.length === 1 ? '1 way' : `${options.length} ways`;
  return isWidened ? `${ways}, walks up to 1 km` : ways;
}

/**
 * A plan in Go here: the one-ride options between where the commuter was as "Go here" was pressed
 * (`from`) and the place, whichever way round, the best five first. Held while the sheet is up and
 * nowhere else, so a reload starts from the map.
 */
export function useGoHere(place: PlanEnd, from: LngLat, index: OneRideIndex) {
  const [there, setThere] = useState(place);
  const [isSwapped, setIsSwapped] = useState(false);
  const [isAllShown, setIsAllShown] = useState(false);
  const [plans, setPlans] = useState(0);
  const { directions, hotspots, links } = index;
  // Every direction's hintuans are measured: some milliseconds, kept off each drag of the sheet.
  const { options, isWidened } = useMemo(() => {
    const map = { directions, hotspots, links };
    return isSwapped ? oneRideOptions(there.at, from, map) : oneRideOptions(from, there.at, map);
  }, [there, from, isSwapped, directions, hotspots, links]);
  const nearest = useMemo(
    () => (options.length === 0 ? nearestParaPlaces(there, { hotspots, links }) : []),
    [options, there, hotspots, links],
  );
  // Each plan starts at its best five, and is said again even when it finds as many as the last.
  const planAgain = () => {
    setIsAllShown(false);
    setPlans(plans + 1);
  };
  return {
    /** The From/To box's two names, S and E. */
    start: isSwapped ? there.name : YOU,
    end: isSwapped ? YOU : there.name,
    /** The place planned to, or from once swapped. */
    placeName: there.name,
    isSwapped,
    /** The two ends as a way's trip has them (GoHereWay). */
    ends: isSwapped
      ? { start: there.at, end: from, endName: YOU_IN_WORDS }
      : { start: from, end: there.at, endName: there.name },
    ...waysShown(options, isAllShown),
    /** Titles two ways have, shown or not: "More ways" then changes no row's words. */
    alike: titlesAlike(options),
    isWidened,
    /** With no option, the Para places nearest to the place. */
    nearest,
    /** Every other plan ends in a space: a live region whose text stays the same is not read out. */
    aloud: `${waysAloud(options, isWidened)}${plans % 2 === 1 ? '\u00a0' : ''}`,
    showAll: () => setIsAllShown(true),
    swap: () => {
      setIsSwapped(!isSwapped);
      planAgain();
    },
    /** One of the nearest places in the place's stead, planned again. */
    planTo: (next: PlanEnd) => {
      setThere(next);
      planAgain();
    },
  };
}
