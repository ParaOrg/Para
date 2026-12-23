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
  /** They had been away from `leftAt` by then, back near it or not. */
  hasLeft: boolean;
  /** `from` is a sure fix: a vague one says neither that they left nor that they are nearly there. */
  isSure: boolean;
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
  /** Planned again so near to `there` that all that is left is the walk. */
  isNearlyThere?: boolean;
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
  /** Where the way being planned again set out from; null for a plan not made again. */
  setOutFrom: LngLat | null;
  /** They have been away from there: nearly there is then not the same as not gone yet. */
  hasLeft: boolean;
  stage: Stage;
}

/**
 * What a plan made again comes to where the commuter is: its ways as held; its ways back to where
 * they were (`startedAt`); or nothing but the walk.
 */
type Stage = 'as-held' | 'back' | 'nearly-there';

/** A plan as where the commuter is by now has it. */
function stagedFor(plan: HeldEnds, { from, isSure }: Pick<CommuterStart, 'from' | 'isSure'>) {
  const isBy = (at: LngLat) => from !== null && haversine(from, at) <= NEAR_MAX_ACCURACY_M;
  const { startedAt, setOutFrom } = plan;
  const isAway = isSure && from !== null && setOutFrom !== null && !isBy(setOutFrom);
  const hasLeft = plan.hasLeft || isAway;
  const goingTo = startedAt ?? (plan.isSwapped ? null : plan.there);
  let stage: Stage = 'as-held';
  if (startedAt && (hasLeft || !isBy(startedAt.at))) stage = 'back';
  if (hasLeft && isSure && goingTo && isBy(goingTo.at)) stage = 'nearly-there';
  return { ...plan, hasLeft, stage };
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
 * said aloud, as both its ends change. One who has left, and is nearly where they are going, there
 * or on any way planned again, is told so in place of its ways.
 */
export function useGoHereEnds(place: PlanEnd, commuter: CommuterStart) {
  const { replans, leftAt } = commuter;
  const [held, setHeld] = useState<HeldEnds>({
    there: place,
    isSwapped: false,
    start: null,
    count: 0,
    replans,
    startedAt: null,
    setOutFrom: null,
    hasLeft: false,
    stage: 'as-held',
  });
  const { startedAt } = held;
  const staged = stagedFor(held, commuter);
  const { stage } = staged;
  const ends: HeldEnds =
    startedAt && stage !== 'as-held' ? { ...staged, there: startedAt, isSwapped: false } : staged;
  const planAgain = (change: Partial<HeldEnds>) => {
    const plan = { ...ends, startedAt: null, ...change, count: ends.count + 1 };
    setHeld(stagedFor(plan, commuter));
  };
  /** Another end: whatever was behind them on the way to the last one is not on the way to it. */
  const planAfresh = (change: Partial<HeldEnds>) =>
    planAgain({ setOutFrom: null, hasLeft: false, ...change });
  if (replans !== held.replans) {
    const wasAt = held.isSwapped && leftAt ? startedAtEnd(leftAt) : null;
    const backTo = startedAt ?? wasAt;
    const there = (held.isSwapped && held.start) || held.there;
    // Swapped, it now goes to its other end: a way of its own, set out on from here.
    const isSameWay = startedAt !== null || !held.isSwapped;
    const pickedStart = held.isSwapped ? held.there : held.start;
    const setOutFrom = (isSameWay && held.setOutFrom) || leftAt || pickedStart?.at || null;
    const again = {
      ...held,
      replans,
      start: null,
      startedAt: backTo,
      setOutFrom,
      hasLeft: commuter.hasLeft || (isSameWay && held.hasLeft),
      count: held.count + 1,
    };
    setHeld(stagedFor(backTo ? again : { ...again, there, isSwapped: false }, commuter));
  } else if (stage !== held.stage) setHeld({ ...staged, count: held.count + 1 });
  return {
    ...ends,
    isNearlyThere: stage === 'nearly-there',
    swap: () => planAgain({ isSwapped: !ends.isSwapped }),
    /** One of the nearest places in the place's stead. */
    planTo: (there: PlanEnd) => planAfresh({ there }),
    /** The same place, from this start. */
    planFrom: (start: PlanEnd) => planAfresh({ start }),
  };
}
