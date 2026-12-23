import { useState } from 'react';

import type { AccountAgreement } from './use-agreement';

/** What the person said to the consent text, short of agreeing. */
export type ConsentRefusal = 'not-now' | 'under-18';

/** The cards in Start's place: after a refusal, or for an account that withdrew its consent. */
export type ConsentCardName = ConsentRefusal | 'withdrawn';

/** What stands in Start's place until the account agrees: the text, or a card. */
export type ConsentView = 'checking' | 'text' | ConsentCardName;

export interface ConsentViewState {
  /** Null once agreed: nothing stands in Start's way. */
  view: ConsentView | null;
  refuse: (refusal: ConsentRefusal) => void;
  /** To the text, from a card or from Account. */
  readAgain: () => void;
}

interface ConsentViewOptions {
  agreement: Pick<AccountAgreement, 'state' | 'record'>;
  isSignedIn: boolean;
  /** Another tab's screen is open, over Record. */
  isAway: boolean;
}

/**
 * Which part of the consent step Record shows. "Not now" holds until the person has been to another
 * tab and back; "I'm under 18" holds for the visit. Neither is kept on the phone, nor sent. One who
 * withdrew is shown the text only once they ask to read it.
 */
export function useConsentView({
  agreement: { state, record },
  isSignedIn,
  isAway,
}: ConsentViewOptions): ConsentViewState {
  const [answer, setAnswer] = useState<ConsentRefusal | 'reading' | null>(null);
  // Set while rendering, as React allows for state that follows other state (use-latch.ts). Never
  // one person's answer for the next on a shared phone, nor a word said before agreeing after it.
  const isOver = !isSignedIn || state === 'agreed' || (isAway && answer === 'not-now');
  if (isOver && answer !== null) setAnswer(null);
  const opening = record && record.withdrawnAt !== null ? 'withdrawn' : 'text';
  const shown = answer === 'reading' ? 'text' : (answer ?? opening);
  return {
    view: state === 'agreed' ? null : state === 'checking' ? 'checking' : shown,
    refuse: setAnswer,
    readAgain: () => setAnswer('reading'),
  };
}
