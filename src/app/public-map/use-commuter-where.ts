import { useRef, useState } from 'react';

import { isVague, NEAR_MAX_ACCURACY_M, type CommuterWhere } from '@/features/routes/model/loop-tip';
import { haversine, type LngLat } from '@/shared/utils/geo';

import { createWentAway } from './went-away';

/** A place told that puts right the one before it, rather than follows the commuter from it. */
export interface WhereCorrection {
  at: LngLat;
  accuracyM: number;
  /** The place before was long out of date, however sharp; else it was only vague. */
  isOutOfDate: boolean;
}

/** The first fix since location came on, and what has come of it. */
export interface WhereFix extends CommuterWhere {
  /** The last correction of where they are; null with none yet. */
  correction: WhereCorrection | null;
}

/**
 * Where the commuter is, as CommuterLocation tells it (the first fix, then each 50 m), kept in
 * memory only, for the tip of a loop's trip: where its timeline leaves from, chosen once as the
 * trip opens (useLoopTip). A ref, not state: a fix renders nothing here, and only the trip's
 * opening reads it. Each place is handed on to each `onPlace` too (useNearerWay's and
 * useRoutesNear's locate). `fix` is the one piece held as state: the first fix since location
 * came on, null with it off, and the last correction, so the page renders on those changes alone (a
 * chip's list near the map's centre sorts again from the commuter, useChipPick; Go here plans again
 * from the place put right, useGoHereStart).
 *
 * Two things correct a place: a vague fix sharpening, and, once the phone has been quiet, a fix more
 * than NEAR_MAX_ACCURACY_M from where they were before that. The first after the quiet is often
 * vague, so it waits for a sharp one, unless the phone had given none before either.
 *
 * `went` hears each place too, for what only the way there tells: that they left, and are back.
 */
export function useCommuterWhere(...onPlace: ((at: LngLat | null) => void)[]) {
  const where = useRef<CommuterWhere | null>(null);
  /** Where they were before the phone went quiet, until a fix says whether they still are. */
  const beforeQuiet = useRef<CommuterWhere | null>(null);
  const [whereFix, setWhereFix] = useState<WhereFix | null>(null);
  const [went] = useState(createWentAway);
  /** What `at` corrects of the last place told, or null; before that place is let go. */
  const correctionBy = (at: CommuterWhere): WhereCorrection | null => {
    const last = where.current;
    if (at.isAfterQuiet) beforeQuiet.current ??= last;
    const old = beforeQuiet.current;
    const isSettled = old !== null && (!isVague(at) || isVague(old));
    if (isSettled) beforeQuiet.current = null;
    const isOutOfDate = isSettled && haversine(old.at, at.at) > NEAR_MAX_ACCURACY_M;
    const isSharpened = last !== null && isVague(last) && !isVague(at);
    return isOutOfDate || isSharpened ? { at: at.at, accuracyM: at.accuracyM, isOutOfDate } : null;
  };
  const handleWhere = (at: CommuterWhere | null) => {
    const correction = at && correctionBy(at);
    where.current = at;
    if (at) went.told(at);
    if (!at) {
      beforeQuiet.current = null;
      setWhereFix(null);
    } else if (correction) setWhereFix((fix) => ({ ...(fix ?? at), correction }));
    else setWhereFix((fix) => fix ?? { ...at, correction: null });
    for (const tell of onPlace) tell(at?.at ?? null);
  };
  const now = () => where.current;
  /** `goHere`: what Go here's start is worked out from (useGoHereStart). */
  return { where, fix: whereFix, goHere: { now, fix: whereFix, went }, handleWhere };
}
