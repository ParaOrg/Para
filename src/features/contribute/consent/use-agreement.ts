import { useReducer } from 'react';

import { agreedVersion, forgetAgreement, keepAgreement, type ConsentChoices } from './agreement';
import { CONSENT_VERSION, hasAgreed } from './consent-version';

export interface AccountAgreement {
  /** The terms the account has agreed to, which a ride started now is made under. */
  version: number;
  /** Whether those are the terms in force: without it History and Account still open. */
  hasAgreed: boolean;
  /** Keeps the account's yes to the terms in force. Throws if there is no account, or the phone refuses. */
  agree: (choices: ConsentChoices) => void;
  /** Takes that yes off this phone, for an account that withdrew it. */
  forget: () => void;
}

/** What `accountId` has agreed to, read off the phone, and how that changes. */
export function useAgreement(
  accountId: string | null,
  inForce = CONSENT_VERSION,
): AccountAgreement {
  // The answer lives on the phone alone; an answer given here is read back from it.
  const [, readAgain] = useReducer((reads: number) => reads + 1, 0);
  const version = agreedVersion(accountId, inForce);
  return {
    version,
    hasAgreed: hasAgreed(version, inForce),
    agree: (choices) => {
      if (accountId === null) throw new Error('Nobody is signed in to agree.');
      keepAgreement(inForce, accountId, { agreedAt: Date.now(), ...choices });
      readAgain();
    },
    forget: () => {
      if (accountId === null) return;
      forgetAgreement(inForce, accountId);
      readAgain();
    },
  };
}
