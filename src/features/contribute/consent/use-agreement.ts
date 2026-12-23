import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useReducer, useRef, useState } from 'react';

import { retryingImport } from '@/shared/utils/retrying-import';

import {
  agreementKey,
  keepAgreement,
  readAgreement,
  type Agreement,
  type ConsentChoices,
} from './agreement';
import { consentStanding, type ConsentRecord } from './consent-rules';
import { ACCOUNT_CONSENT_VERSION, CONSENT_VERSION } from './consent-version';
import { accountKeys } from '../api/account-keys';
import { canUpload } from '../api/contribute-config';
import { useLoadGiveUp } from '../common/use-load-give-up';

// Apart from the page's opening, with the requests it makes.
const loadSettleConsent = retryingImport(() => import('./settle-consent'));

/** Between tries while Para does not answer: doubled each time, up to the most. */
const FIRST_WAIT_MS = 15_000;
const MOST_WAIT_MS = 5 * 60_000;

/** `checking` while Para is asked for the first time, with no answer on the phone. */
export type ConsentState = 'checking' | 'needed' | 'agreed';

export interface AccountAgreement {
  /** Whose it is: null for no account. */
  accountId: string | null;
  /**
   * Whether the account has agreed to the terms in force. Without it History and Account still open.
   * A build with no accounts sends nothing, so there is nothing to agree to.
   */
  state: ConsentState;
  /** The terms the account has agreed to, which a ride started now is made under. */
  version: number;
  /** Whether Para holds that agreement: no ride is sent before. */
  isRecorded: boolean;
  /** Keeps the account's yes, and sends it. Throws if there is no account, or the phone refuses. */
  agree: (choices: ConsentChoices) => void;
  /** What the phone keeps, and what Para holds: undefined until it answered, null for nothing. */
  kept: Agreement | null;
  record: ConsentRecord | null | undefined;
  /** When Para last answered on this visit, or 0. */
  answeredAt: number;
  /** Whether Para is being asked now. */
  isAsking: boolean;
  /** Asks Para again. */
  askAgain: () => void;
}

/**
 * What `accountId`, null for no account, has agreed to: the phone's copy at once, and Para's record
 * as it answers. Asked again as the phone comes back online or to the front, and after a while when
 * Para did not answer, which also sends a yes that waited, and hears of a withdrawal made on another
 * phone.
 */
export function useAgreement(accountId: string | null): AccountAgreement {
  const queryClient = useQueryClient();
  // The phone's copy changes here, in another tab and as Para answers; it is read on every render.
  const [, readAgain] = useReducer((reads: number) => reads + 1, 0);
  const failures = useRef(0);
  const asked = useQuery({
    queryKey: accountKeys.consent(accountId),
    queryFn: async () => {
      if (accountId === null) return null;
      failures.current += 1;
      const { settleConsent } = await loadSettleConsent();
      const record = await settleConsent(accountId, CONSENT_VERSION);
      failures.current = 0;
      return record;
    },
    enabled: accountId !== null,
    staleTime: Infinity,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
    refetchInterval: ({ state }) =>
      state.status === 'error' &&
      Math.min(FIRST_WAIT_MS * 2 ** (failures.current - 1), MOST_WAIT_MS),
  });
  const giveUp = useLoadGiveUp(asked.isLoading);
  // Shown the text once, an account is never sent back to waiting: another try would take the text
  // from under someone reading it, and their ticks with it.
  const isWaiting = asked.isLoading && !giveUp.hasGivenUp;
  const [knownFor, setKnownFor] = useState<string | null>(null);
  if (!isWaiting && knownFor !== accountId) setKnownFor(accountId);

  useEffect(() => {
    if (accountId === null) return;
    const handleStorage = ({ key, newValue }: StorageEvent) => {
      // A null key is the whole storage cleared.
      if (key !== null && key !== agreementKey(CONSENT_VERSION, accountId)) return;
      readAgain();
      // Withdrawn in another tab: what Para said before that no longer stands.
      if (newValue === null) {
        void queryClient.resetQueries({ queryKey: accountKeys.consent(accountId) });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [accountId, queryClient]);

  const record = asked.data;
  const kept = accountId === null ? null : readAgreement(CONSENT_VERSION, accountId);
  const { hasAgreed, isRecorded } = consentStanding(kept, record ?? null, CONSENT_VERSION);
  const isChecking = isWaiting && knownFor !== accountId;
  const askAgain = () =>
    void queryClient.invalidateQueries({ queryKey: accountKeys.consent(accountId) });
  return {
    accountId,
    state: hasAgreed || !canUpload() ? 'agreed' : isChecking ? 'checking' : 'needed',
    version: hasAgreed ? CONSENT_VERSION : ACCOUNT_CONSENT_VERSION,
    isRecorded,
    agree: (choices) => {
      if (accountId === null) throw new Error('Nobody is signed in to agree.');
      keepAgreement(CONSENT_VERSION, accountId, {
        agreedAt: Date.now(),
        ...choices,
        isRecorded: false,
        afterWithdrawal: record && record.withdrawnAt !== null ? record.id : null,
      });
      readAgain();
      askAgain();
    },
    kept,
    record,
    answeredAt: asked.dataUpdatedAt,
    isAsking: asked.isFetching,
    askAgain,
  };
}
