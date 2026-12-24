import { useState } from 'react';

import type { AccountAgreement } from './use-agreement';

/** What the person said to the consent text, short of agreeing. */
export type ConsentRefusal = 'not-now' | 'under-18';

/** What stands in Start's place until the account agrees: the text, or a card after a refusal. */
export type ConsentView = 'checking' | 'text' | ConsentRefusal;

export interface ConsentViewState {
  /** Null once agreed: nothing stands in Start's way. */
  view: ConsentView | null;
  refuse: (refusal: ConsentRefusal) => void;
  /** Back to the text from a card. */
  readAgain: () => void;
}

interface ConsentViewOptions {
  state: AccountAgreement['state'];
  isSignedIn: boolean;
  /** Another tab's screen is open, over Record. */
  isAway: boolean;
}

/**
 * Which part of the consent step Record shows. "Not now" holds until the person has been to another
 * tab and back; "I'm under 18" holds for the visit. Neither is kept on the phone, nor sent.
 */
export function useConsentView({
  state,
  isSignedIn,
  isAway,
}: ConsentViewOptions): ConsentViewState {
  const [refusal, setRefusal] = useState<ConsentRefusal | null>(null);
  // Set while rendering, as React allows for state that follows other state (use-latch.ts). Never
  // one person's answer for the next on a shared phone, nor a word said before agreeing after it.
  const isOver = !isSignedIn || state === 'agreed' || (isAway && refusal === 'not-now');
  if (isOver && refusal !== null) setRefusal(null);
  return {
    view: state === 'agreed' ? null : state === 'checking' ? 'checking' : (refusal ?? 'text'),
    refuse: setRefusal,
    readAgain: () => setRefusal(null),
  };
}
