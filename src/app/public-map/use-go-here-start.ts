import { useState } from 'react';

import type { GoHereStart } from '@/features/routes/cards/go-here-sheet';
import { isVague, type CommuterWhere } from '@/features/routes/model/loop-tip';
import type { LngLat } from '@/shared/utils/geo';

import type { SaidNote } from './page-toasts';
import type { WhereFix } from './use-commuter-where';

/** What the start turns on, of where the commuter is (useCommuterWhere, the locator). */
export interface StartWhere {
  /** The first fix since location came on, and where a vague one sharpened; null with it off. */
  fix: WhereFix | null;
  /** Asks for location, as the locate button does. */
  turnOn: () => void;
  /** What the locator said last of a fix it cannot get; null with nothing to say. */
  note: SaidNote | null;
}

/**
 * Where Go here starts from (GoHereStart). With location off it asks, once a visit: the answer is
 * held here, in memory, so a reload asks again, and "Re-plan from here" asks again each time.
 * "Turn on location" is answered by the locator: a fix is the start, and a note (refused, or none
 * to be had) is "Pick a start instead", as the locator's own toast says why. Until then, and while
 * a fix is only slow, the question stands. Each answer brings the sheet back up (`raise`), for
 * what comes next in it.
 *
 * A vague fix is a start as any other is, since some phones never give a better one; it is planned
 * from again, once, where the commuter turns out to be as it sharpens, unless a way was opened by
 * then (`settle`): that ride is the one they are looking at.
 */
export function useGoHereStart(where: StartWhere, isOpen: boolean, raise: () => void) {
  const { fix, note, turnOn } = where;
  const [from, setFrom] = useState<LngLat | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [replans, setReplans] = useState(0);
  // The note standing as "Turn on location" was pressed: only one said after it is its answer.
  const [asked, setAsked] = useState<{ note: SaidNote | null } | null>(null);
  // Started from a vague fix: which sharpening was the last by then, so only a later one counts.
  const [vague, setVague] = useState<{ sharpenedAt: LngLat | null } | null>(null);
  const startFrom = (at: CommuterWhere | null, sharpenedAt: LngLat | null) => {
    setFrom(at?.at ?? null);
    setVague(at && isVague(at) ? { sharpenedAt } : null);
  };
  const unlocated = hasAnswered ? 'search' : 'ask';
  const step: GoHereStart['step'] = from ? 'known' : unlocated;
  if (isOpen && step === 'ask') {
    const isTold = asked !== null && note !== null && note !== asked.note;
    const isRefused = isTold && !note.note.isStillLooking;
    if (fix) startFrom(fix, null);
    if (fix || isRefused) setHasAnswered(true);
  }
  if (isOpen && vague && fix?.sharpenedAt && fix.sharpenedAt !== vague.sharpenedAt) {
    setFrom(fix.sharpenedAt);
    setVague(null);
  }
  return {
    step,
    from,
    replans,
    /** Go here opens: from where the commuter is now, or null with location off. */
    begin: (at: CommuterWhere | null) => {
      startFrom(at, fix?.sharpenedAt ?? null);
      setAsked(null);
    },
    /**
     * "Re-plan from here": as above, but with location off it asks however it was answered before:
     * where they are is what they want now, not a start to pick.
     */
    replan: (at: CommuterWhere | null) => {
      startFrom(at, fix?.sharpenedAt ?? null);
      setAsked(null);
      setHasAnswered(at !== null && hasAnswered);
      setReplans(replans + 1);
    },
    /** A way is opened: the start stays as it is from here. */
    settle: () => setVague(null),
    onTurnOn: () => {
      setAsked({ note });
      raise();
      turnOn();
    },
    onPickStart: () => {
      setHasAnswered(true);
      raise();
    },
  };
}
