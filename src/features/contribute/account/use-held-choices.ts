import { useRef, useState } from 'react';

import { useConsentChoicesMutation } from '../api/use-consent-choices-mutation';
import type { ConsentChoices } from '../consent/agreement';
import { ConsentNotAskedError } from '../consent/change-consent';
import type { AccountAgreement } from '../consent/use-agreement';

/** One of the two free choices, as Your agreement shows and saves it. */
export interface HeldChoice {
  /**
   * As it was tapped until Para has answered for it, then as Para has it. With no answer to be had,
   * as Para last said.
   */
  isOn: boolean;
  /** Why the last tap was not taken, or null. The box is back as Para has it: a tap tries again. */
  error: Error | null;
  isSaved: boolean;
  /** No answer came, so Para is being asked what it has. A tap does nothing meanwhile. */
  isChecking: boolean;
  /** That could not be learned either. */
  isUnconfirmed: boolean;
  /** Asks Para again what it has, and sends no choice. Being asked already, it is left to answer. */
  checkAgain: () => void;
  change: (isOn: boolean) => void;
}

/** A tap Para never answered for, and what was found out since. */
interface LostTap {
  tapped: Partial<ConsentChoices>;
  /** When Para had last answered, as the tap was lost: any later answer tells what became of it. */
  answeredAt: number;
  /** Para was asked again, whether it answered or not. */
  isAskedAgain?: boolean;
  isPutBack?: boolean;
  isTaken?: boolean;
}

type ParaAnswers = Pick<AccountAgreement, 'answeredAt' | 'isAsking' | 'askAgain'>;

/**
 * A choice with a request of its own, so news of one is never taken for the other's. What the box
 * shows and says must never have a person who tries again ask for the opposite: with no answer, it
 * is not open to a tap until it is known, or put back as Para last had it.
 */
function useHeldChoice(
  choice: keyof ConsentChoices,
  accountId: string,
  standing: ConsentChoices,
  { answeredAt, isAsking, askAgain }: ParaAnswers,
): HeldChoice {
  const [tapped, setTapped] = useState<Partial<ConsentChoices> | null>(null);
  const [lastLost, setLastLost] = useState<LostTap | null>(null);
  // The last tap, for a request that was sent before it and ends after it: its news is of no use by
  // then, and must not stand in for the last one's. A ref, as that request holds an older render's
  // functions.
  const lastTap = useRef<Partial<ConsentChoices> | null>(null);
  const { mutate, variables, isPending, isSuccess, error } = useConsentChoicesMutation(accountId, {
    onLost: (change, lastAnsweredAt) => {
      if (change === lastTap.current) setLastLost({ tapped: change, answeredAt: lastAnsweredAt });
    },
    onAskedAgain: (change) =>
      setLastLost((lost) => (lost?.tapped === change ? { ...lost, isAskedAgain: true } : lost)),
  });
  // Drawn from the tap itself: news of its request comes a moment later, and a box drawn between
  // the two as Para has it would go back and forth.
  const isWaiting = tapped !== null && (variables !== tapped || isPending);
  // Not even sent, the box is as Para has it, and a tap asks for the same again. Not so where a tap
  // before it is what nobody can tell of: then the box already shows what was asked for.
  const isPlain = error instanceof ConsentNotAskedError && standing[choice] !== tapped?.[choice];
  const isLost = !isWaiting && error !== null && !isPlain;
  const lost = isLost && lastLost?.tapped === tapped ? lastLost : null;
  const isUnknown = lost !== null && answeredAt === lost.answeredAt;
  const isFoundTaken = lost !== null && !isUnknown && standing[choice] === lost.tapped[choice];
  // Kept once seen, as React allows while rendering: another phone's change after it is no news of
  // this tap, and a later try to reach Para does not draw the box to and fro.
  if (isFoundTaken && !lost.isTaken) setLastLost({ ...lost, isTaken: true });
  // `isAsking` alone comes a moment late: before Para is asked again, it says that nobody asks.
  const isAskOver = lost?.isAskedAgain === true && !isAsking;
  if (isUnknown && isAskOver && !lost.isPutBack) setLastLost({ ...lost, isPutBack: true });

  const isTaken = isFoundTaken || lost?.isTaken === true;
  const isChecking = isUnknown && !lost.isPutBack;
  const shown = isWaiting || isChecking ? tapped?.[choice] : undefined;
  return {
    isOn: shown ?? standing[choice],
    error: isWaiting || isUnknown || isTaken ? null : error,
    isSaved: !isWaiting && (isSuccess || isTaken),
    isChecking,
    isUnconfirmed: isUnknown && !isChecking,
    checkAgain: () => {
      if (!isAsking) askAgain();
    },
    change: (isOn) => {
      if (isChecking) return;
      const change = { [choice]: isOn };
      lastTap.current = change;
      setTapped(change);
      mutate(change);
    },
  };
}

/** `accountId`'s two free choices as Your agreement shows and saves them, over what Para has. */
export function useHeldChoices(
  accountId: string,
  standing: ConsentChoices,
  answers: ParaAnswers,
): Record<keyof ConsentChoices, HeldChoice> {
  return {
    maySell: useHeldChoice('maySell', accountId, standing, answers),
    mayTrain: useHeldChoice('mayTrain', accountId, standing, answers),
  };
}
