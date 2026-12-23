import { useState } from 'react';

import type { PlanEnd } from '../model/nearest-para-places';

/** The commuter's end of a plan: where they are, or, with location off, a start they picked. */
export interface CommuterEnd extends PlanEnd {
  /** Where they are: called "here", never by a name. */
  isYou: boolean;
}

/** A plan Go here looks for ways on. */
export interface GoHerePlanned {
  here: CommuterEnd;
  /** The place asked for, or the one tapped in its stead. */
  there: PlanEnd;
  /** Leaving from the place, to `here`. */
  isSwapped: boolean;
  /** Counts the plans made: each is said aloud, even when it finds as many ways as the last. */
  count: number;
}

/** Go here's two ends as they are held: `here` is the start picked, or the commuter's own place. */
interface HeldEnds extends Omit<GoHerePlanned, 'here'> {
  /** The start picked, with location off; null until one is. */
  start: PlanEnd | null;
  /** The re-plans already in it. */
  replans: number;
}

/**
 * The place Go here plans to, which way round, and the start picked for it. Held while the sheet is
 * up and nowhere else, so a reload starts from the map. Each re-plan (`replans`, a count) is from
 * the commuter to the same place: whatever start was picked is let go, and a swap undone.
 */
export function useGoHereEnds(place: PlanEnd, replans: number) {
  const [ends, setEnds] = useState<HeldEnds>({
    there: place,
    isSwapped: false,
    start: null,
    count: 0,
    replans,
  });
  const planAgain = (change: Partial<HeldEnds>) =>
    setEnds({ ...ends, ...change, count: ends.count + 1 });
  if (replans !== ends.replans) planAgain({ replans, start: null, isSwapped: false });
  return {
    ...ends,
    swap: () => planAgain({ isSwapped: !ends.isSwapped }),
    /** One of the nearest places in the place's stead. */
    planTo: (there: PlanEnd) => planAgain({ there }),
    /** The same place, from this start. */
    planFrom: (start: PlanEnd) => planAgain({ start }),
  };
}
