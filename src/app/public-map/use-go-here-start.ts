import { useEffect, useState } from 'react';

import type { GoHereStart } from '@/features/routes/cards/go-here-sheet';
import { isVague, type CommuterWhere } from '@/features/routes/model/loop-tip';
import type { LngLat } from '@/shared/utils/geo';

import type { SaidNote } from './page-toasts';
import type { WhereFix } from './use-commuter-where';

/** What the start turns on, of where the commuter is (useCommuterWhere, the locator). */
export interface StartWhere {
  /** The first fix since location came on, and where a vague one sharpened; null with it off. */
  fix: WhereFix | null;
  /** Where they are now, read as it is asked for. */
  now: () => CommuterWhere | null;
  /** Asks for location, as the locate button does. */
  turnOn: () => void;
  /** What the locator said last of a fix it cannot get; null with nothing to say. */
  note: SaidNote | null;
}

/**
 * Where Go here starts from (GoHereStart). With location off it asks, once a visit: the answer is
 * held here, in memory, so a reload asks again. "Turn on location" is answered by the locator: a
 * fix is the start, and a note (refused, or none to be had) is "Pick a start instead", as the
 * locator's own toast says why. Until then the question stands, saying they are being found
 * (`isFinding`) up to the first word of it; "No fix yet" is one, and a fix may still come. Asked
 * for again after that, the locator says it again at once and then no more, so it is no answer: they
 * are being found for as long as the browser may look. The start's search asks the same way, and
 * typing in it forgoes the answer. Each answer brings the sheet back up (`raise`), for what comes
 * next in it.
 *
 * A vague fix is a start as any other is, since some phones never give a better one; it is planned
 * from again, once, where the commuter turns out to be as it sharpens, unless a way was opened by
 * then (`settle`): that ride is the one they are looking at.
 */
export function useGoHereStart(where: StartWhere, isOpen: boolean, raise: () => void) {
  const { fix, note, now, turnOn } = where;
  const [from, setFrom] = useState<LngLat | null>(null);
  const [hasAnswered, setHasAnswered] = useState(false);
  // The note standing as "Turn on location" was pressed: only one said after it is its answer.
  const [asked, setAsked] = useState<{ note: SaidNote | null; isOver?: boolean } | null>(null);
  // Started from a vague fix: which sharpening was the last by then, so only a later one counts.
  const [vague, setVague] = useState<{ sharpenedAt: LngLat | null } | null>(null);
  const startFrom = (at: CommuterWhere | null, sharpenedAt: LngLat | null) => {
    setFrom(at?.at ?? null);
    setVague(at && isVague(at) ? { sharpenedAt } : null);
  };
  const unlocated = hasAnswered ? 'search' : 'ask';
  const step: GoHereStart['step'] = from ? 'known' : unlocated;
  const isSaidAgain = note?.note.isStillLooking === true && note.note === asked?.note?.note;
  const hasNews = note !== null && note !== asked?.note && !isSaidAgain;
  const isTold = asked !== null && (hasNews || asked.isOver === true);
  const isFinding = asked !== null && !isTold && !fix;
  const isRefused = isTold && hasNews && !note.note.isStillLooking;
  const isFound = fix !== null && (step === 'ask' || asked !== null);
  if (isOpen && !from && (isFound || isRefused)) {
    if (isFound) startFrom(fix, null);
    setHasAnswered(true);
    setAsked(null);
  }
  if (isOpen && vague && fix?.sharpenedAt && fix.sharpenedAt !== vague.sharpenedAt) {
    setFrom(fix.sharpenedAt);
    setVague(null);
  }
  const waitMs = (isFinding && asked.note?.note.looksAgainMs) || null;
  useEffect(() => {
    if (waitMs === null) return;
    const end = () => setAsked((last) => last && { ...last, isOver: true });
    const timer = window.setTimeout(end, waitMs);
    return () => window.clearTimeout(timer);
  }, [waitMs]);
  const forgo = () => setAsked(null);
  return {
    step,
    from,
    at: fix && (fix.sharpenedAt ?? fix.at),
    isFinding,
    /** Go here opens: from where the commuter is now, or null with location off. */
    begin: (at: CommuterWhere | null) => {
      startFrom(at, fix?.sharpenedAt ?? null);
      // Closed and opened while they are being found: they still are.
      if (!isFinding) forgo();
    },
    /** A way is opened: the start stays as it is from here. */
    settle: () => setVague(null),
    onTurnOn: () => {
      if (isFinding) return;
      raise();
      const at = now();
      if (at) startFrom(at, fix?.sharpenedAt ?? null);
      else {
        setAsked({ note });
        turnOn();
      }
    },
    onForgo: forgo,
    onPickStart: () => {
      forgo();
      setHasAnswered(true);
      raise();
    },
  };
}
