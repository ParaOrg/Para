import { useState } from 'react';

import { useConsentChoicesMutation } from '../api/use-consent-choices-mutation';
import type { ConsentChoices } from '../consent/agreement';

interface HeldChoices {
  /**
   * What each box shows: as it was tapped until Para has answered for it, then what Para has. With
   * no answer it stays until Para has been asked again, beside `error`: the change may be there.
   */
  choices: ConsentChoices;
  /** Why the last change was not taken, or null. */
  error: Error | null;
  isSaved: boolean;
  /** Saves the box that was tapped, and no other. */
  change: (change: Partial<ConsentChoices>) => void;
}

/** One box, with a request of its own, so a refusal of one is not lost when the other is tapped. */
function useHeldBox(accountId: string) {
  const [tapped, setTapped] = useState<Partial<ConsentChoices> | null>(null);
  const { mutate, variables, isPending, isSuccess, error } = useConsentChoicesMutation(
    accountId,
    (change) => setTapped((last) => (last === change ? null : last)),
  );
  // Drawn from the tap itself: news of its request comes a moment later, and a box drawn between
  // the two as Para has it would go back and forth.
  const isWaiting = tapped !== null && (variables !== tapped || isPending);
  const isHeld = isWaiting || error !== null;
  return {
    held: isHeld ? tapped : null,
    error: isWaiting ? null : error,
    isSaved: !isHeld && isSuccess,
    change: (change: Partial<ConsentChoices>) => {
      setTapped(change);
      mutate(change);
    },
  };
}

/** `accountId`'s two free choices as Your agreement shows and saves them, over what Para has. */
export function useHeldChoices(accountId: string, standing: ConsentChoices): HeldChoices {
  const selling = useHeldBox(accountId);
  const training = useHeldBox(accountId);
  const error = selling.error ?? training.error;
  const isHeld = selling.held !== null || training.held !== null;
  return {
    choices: { ...standing, ...selling.held, ...training.held },
    error,
    isSaved: !isHeld && error === null && (selling.isSaved || training.isSaved),
    change: (change) => (change.maySell === undefined ? training : selling).change(change),
  };
}
