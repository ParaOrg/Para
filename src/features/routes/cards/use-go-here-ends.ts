import { useState } from 'react';

import { haversine, type LngLat } from '@/shared/utils/geo';

import { NEAR_MAX_ACCURACY_M } from '../model/loop-tip';
import type { PlanEnd } from '../model/nearest-para-places';

/** Where the plan has the commuter, and "Re-plan from here" as it moves that. */
export interface CommuterStart {
  /**
   * Where the commuter was as "Go here" or "Re-plan from here" was pressed, or as location came
   * on; null until then.
   */
  from: LngLat | null;
  /** How many times "Re-plan from here" was pressed: each starts the plan again. */
  replans: number;
  /** `from` as the last of them found it: null with location off, or a start picked. */
  leftAt: LngLat | null;
}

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

/** Go here's ends as held: the start picked, if any, where a plan has `here` (GoHerePlan works it out). */
interface HeldEnds extends Omit<GoHerePlanned, 'here'> {
  /** The start picked, with location off; null until one is. */
  start: PlanEnd | null;
  /** The re-plans already in it. */
  replans: number;
  /** Where the commuter was, planned back to again; null for any other plan. */
  startedAt: PlanEnd | null;
  /** They are away from there, so the plan goes back to it. */
  hasLeft: boolean;
}

/** Where they were as they planned the way back to it: a point with no name of its own. */
const startedAtEnd = (at: LngLat): PlanEnd => ({
  name: 'Where you started',
  inWords: 'where you started',
  at,
});

/**
 * The place Go here plans to, which way round, and the start picked for it. Held while the sheet is
 * up and nowhere else, so a reload starts from the map. Each re-plan is from the commuter to where
 * the plan was going: the place, or, swapped, the start picked or where they were. The other end is
 * let go, and the swap undone.
 *
 * On the way back to where they were, a commuter who has not left it has nowhere to be planned to:
 * the plan stays as it was, from the place, until a fix puts them somewhere else: a new plan then,
 * said aloud, as both its ends change.
 */
export function useGoHereEnds(place: PlanEnd, { from, replans, leftAt }: CommuterStart) {
  const [held, setHeld] = useState<HeldEnds>({
    there: place,
    isSwapped: false,
    start: null,
    count: 0,
    replans,
    startedAt: null,
    hasLeft: false,
  });
  const { startedAt } = held;
  const isAwayFrom = (end: PlanEnd | null) =>
    end !== null && (!from || haversine(from, end.at) > NEAR_MAX_ACCURACY_M);
  const hasLeft = isAwayFrom(startedAt);
  const ends: HeldEnds =
    startedAt && hasLeft ? { ...held, there: startedAt, isSwapped: false } : held;
  const planAgain = (change: Partial<HeldEnds>) =>
    setHeld({ ...ends, startedAt: null, hasLeft: false, ...change, count: ends.count + 1 });
  if (replans !== held.replans) {
    const wasAt = held.isSwapped && leftAt ? startedAtEnd(leftAt) : null;
    const backTo = startedAt ?? wasAt;
    const there = (held.isSwapped && held.start) || held.there;
    if (backTo) {
      const away = { startedAt: backTo, hasLeft: isAwayFrom(backTo) };
      setHeld({ ...held, ...away, replans, start: null, count: held.count + 1 });
    } else planAgain({ replans, there, start: null, isSwapped: false });
  } else if (hasLeft !== held.hasLeft) setHeld({ ...held, hasLeft, count: held.count + 1 });
  return {
    ...ends,
    swap: () => planAgain({ isSwapped: !ends.isSwapped }),
    /** One of the nearest places in the place's stead. */
    planTo: (there: PlanEnd) => planAgain({ there }),
    /** The same place, from this start. */
    planFrom: (start: PlanEnd) => planAgain({ start }),
  };
}
