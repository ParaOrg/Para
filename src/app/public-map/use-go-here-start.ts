import { useState } from 'react';

import type { GoHereStart } from '@/features/routes/cards/go-here-sheet';
import type { LngLat } from '@/shared/utils/geo';

import type { SaidNote } from './page-toasts';

/** What the start turns on, of where the commuter is (useCommuterWhere, the locator). */
export interface StartWhere {
  /** The first fix since location came on; null with it off. */
  fix: LngLat | null;
  /** Asks for location, as the locate button does. */
  turnOn: () => void;
  /** What the locator said last of a fix it cannot get; null with nothing to say. */
  note: SaidNote | null;
}

/**
 * Where Go here starts from (GoHereStart). With location off it asks, once a visit: the answer is
 * held here, in memory, so a reload asks again. "Turn on location" is answered by the locator: a
 * fix is the start, and a note (refused, or none to be had) is "Pick a start instead", as the
 * locator's own toast says why. Until then, and while a fix is only slow, the question stands.
 * Each answer brings the sheet back up (`raise`), for what comes next in it.
 */
export function useGoHereStart(where: StartWhere, isOpen: boolean, raise: () => void) {
  const { fix, note, turnOn } = where;
  const [from, setFrom] = useState<LngLat | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  // The note standing as "Turn on location" was pressed: only one said after it is its answer.
  const [asked, setAsked] = useState<{ note: SaidNote | null } | null>(null);
  const unlocated = hasAnswered ? 'search' : 'ask';
  const step: GoHereStart['step'] = from ? 'known' : unlocated;
  if (isOpen && step === 'ask') {
    const isTold = asked !== null && note !== null && note !== asked.note;
    const isRefused = isTold && !note.note.isStillLooking;
    if (fix) setFrom(fix);
    if (fix || isRefused) setHasAnswered(true);
  }
  return {
    step,
    from,
    /** Go here opens: from where the commuter is now, or null with location off. */
    begin: (at: LngLat | null) => {
      setFrom(at);
      setAsked(null);
    },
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
