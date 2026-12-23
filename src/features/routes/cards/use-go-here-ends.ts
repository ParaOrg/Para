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

/**
 * The place Go here plans to, and which way round. Held while the sheet is up and nowhere else, so
 * a reload starts from the map.
 */
export function useGoHereEnds(place: PlanEnd) {
  const [plan, setPlan] = useState({ there: place, isSwapped: false, count: 0 });
  const planAgain = (change: Partial<typeof plan>) =>
    setPlan({ ...plan, ...change, count: plan.count + 1 });
  return {
    plan,
    swap: () => planAgain({ isSwapped: !plan.isSwapped }),
    /** One of the nearest places in the place's stead. */
    planTo: (there: PlanEnd) => planAgain({ there }),
    /** The same place, from another start. */
    planAgain: () => planAgain({}),
  };
}
