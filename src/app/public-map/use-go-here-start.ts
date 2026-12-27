import { useEffect, useState } from 'react';

import type { GoHereStart } from '@/features/routes/cards/go-here-sheet';
import { isVague, type CommuterWhere } from '@/features/routes/model/loop-tip';

import type { SaidNote } from './page-toasts';
import type { WhereCorrection, WhereFix } from './use-commuter-where';
import type { WentAway } from './went-away';

/** What the start turns on, of where the commuter is (useCommuterWhere, the locator). */
export interface StartWhere {
  /** The first fix since location came on, and the last correction; null with it off. */
  fix: WhereFix | null;
  /** Where they are now, read as it is asked for. */
  now: () => CommuterWhere | null;
  /** Asks for location, as the locate button does. */
  turnOn: () => void;
  /** The same, with no toast of "No fix yet" while Go here says they are being found. */
  look: () => void;
  /** Whether they have been away from where Go here last had them. */
  went: WentAway;
  /** What the locator said last of a fix it cannot get; null with nothing to say. */
  note: SaidNote | null;
}

/**
 * Where Go here starts from (GoHereStart). With location off it asks, once a visit: the answer is
 * held here, in memory, so a reload asks again, and "Re-plan from here" asks again each time.
 * "Turn on location" is answered by the locator: a fix is the start, and a note (refused, or none
 * to be had) is "Pick a start instead", as the locator's own toast says why. Until then the
 * question stands, saying they are being found (`isFinding`) up to the first word of it; "No fix
 * yet" is one, and a fix may still come. Asked for again after that, the locator keeps its toast to
 * itself (`isHushed`), which is no answer, and says it again once the browser has looked again; a
 * browser that says nothing then is waited for no longer than it may look. The start's search asks
 * the same way, and typing in it forgoes the answer. Each answer brings the sheet back up
 * (`raise`), for what comes next in it.
 *
 * A vague fix is a start as any other is, since some phones never give a better one, and so is one
 * the phone gave before it was locked, which nothing here can tell from a new one. Either is
 * planned from again, once, where the commuter turns out to be (WhereCorrection), unless a way was
 * opened by then (`settle`): that ride is the one they are looking at. A ride's own moves are none.
 */
export function useGoHereStart(where: StartWhere, isOpen: boolean, raise: () => void) {
  const { fix, note, now, look, went } = where;
  const [start, setStart] = useState<CommuterWhere | null>(null);
  const from = start?.at ?? null;
  const [hasAnswered, setHasAnswered] = useState(false);
  const [replanned, setReplanned] = useState<Pick<GoHereStart, 'replans' | 'leftAt' | 'hasLeft'>>({
    replans: 0,
    leftAt: null,
    hasLeft: false,
  });
  // The note standing as "Turn on location" was pressed: only one said after it is its answer.
  const [asked, setAsked] = useState<{ note: SaidNote | null; isOver?: boolean } | null>(null);
  // A start that one correction may still put right: the last there was by then, as only a later one
  // counts, and whether the start was vague, as a sharp one has nothing to sharpen.
  const [awaited, setAwaited] = useState<{ last: WhereCorrection | null; isVague: boolean } | null>(
    null,
  );
  const startFrom = (at: CommuterWhere | null, last: WhereCorrection | null) => {
    setStart(at);
    setAwaited(at && { last, isVague: isVague(at) });
  };
  const unlocated = hasAnswered ? 'search' : 'ask';
  const step: GoHereStart['step'] = from ? 'known' : unlocated;
  const hasNews = note !== null && note !== asked?.note && !note.note.isHushed;
  const isTold = asked !== null && (hasNews || asked.isOver === true);
  const isFinding = asked !== null && !isTold && !fix;
  const isRefused = isTold && hasNews && !note.note.isStillLooking;
  const isFound = fix !== null && (step === 'ask' || asked !== null);
  if (isOpen && !from && (isFound || isRefused)) {
    if (isFound) startFrom(fix, null);
    setHasAnswered(true);
    setAsked(null);
  }
  const correction = fix?.correction ?? null;
  const isNew = awaited !== null && correction !== null && correction !== awaited.last;
  if (isOpen && isNew && (awaited.isVague || correction.isOutOfDate)) {
    setStart(correction);
    setAwaited(null);
  }
  useEffect(() => went.mark(start), [went, start]);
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
    isSure: start !== null && !isVague(start),
    at: fix && (correction?.at ?? fix.at),
    isFinding,
    ...replanned,
    /** Go here opens: from where the commuter is now, or null with location off. */
    begin: (at: CommuterWhere | null) => {
      startFrom(at, correction);
      // Closed and opened while they are being found: they still are.
      if (!isFinding) forgo();
    },
    /**
     * "Re-plan from here": as above, but with location off it asks however it was answered before:
     * where they are is what they want now, not a start to pick.
     */
    replan: (at: CommuterWhere | null) => {
      startFrom(at, correction);
      forgo();
      setHasAnswered(at !== null && hasAnswered);
      setReplanned({
        replans: replanned.replans + 1,
        leftAt: from,
        hasLeft: went.hasLeft(),
      });
    },
    /** A way is opened: the start stays as it is from here. */
    settle: () => setAwaited(null),
    onTurnOn: () => {
      if (isFinding) return;
      raise();
      const at = now();
      if (at) startFrom(at, correction);
      else {
        setAsked({ note });
        look();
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
