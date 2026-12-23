import { createContext, useContext } from 'react';

import { useAccountGate, type AccountGateState } from './account/use-account-gate';
import { useOtherAccountWatch } from './account/use-other-account-watch';
import { isAccountConfirmed, useAccountQuery } from './api/use-account-query';
import type { EarlierQuestion } from './consent/earlier-recordings-panel';
import { useAgreement, type AccountAgreement } from './consent/use-agreement';
import { useEarlierQuestion } from './consent/use-earlier-question';
import type { RecordingState } from './recorder/recording-state';
import { useRecording } from './recorder/use-recording';
import { useUploads, type Uploads } from './uploads/use-uploads';
import { useOwnRides } from './use-own-rides';

/** What goes on whichever screen shows: the ride, its uploads, and whose they are. */
export interface RecorderHostState {
  /** The recorder, with its GPS watch and its wake lock; of its rides, the account's own alone. */
  recording: RecordingState;
  /** How many rides of other accounts wait unsent on this phone: all that is said of them. */
  othersWaitingCount: number;
  accountGate: AccountGateState;
  /** What the account has agreed to, apart from being signed in. */
  agreement: AccountAgreement;
  uploads: Uploads;
  /** The question about earlier recordings for the Ready screen, or null when none is open. */
  earlierQuestion: EarlierQuestion | null;
}

export const RecorderHostContext = createContext<RecorderHostState | null>(null);

/** Runs the recorder, its uploads and the account's checks. Called once, by RecorderHost. */
export function useRecorderHostState(): RecorderHostState {
  const accountQuery = useAccountQuery();
  const accountGate = useAccountGate();
  useOtherAccountWatch();
  const accountId = accountQuery.data?.id ?? null;
  const isSignedIn = accountGate === 'ready';
  // Only once the account is finished: signing up has its own steps first.
  const ownerId = isSignedIn ? accountId : null;
  const agreement = useAgreement(ownerId);
  const hasAgreed = agreement.state === 'agreed';
  const { recording, othersWaitingCount } = useOwnRides(
    useRecording(agreement.version, ownerId),
    ownerId,
  );
  // Signed in and agreed are two things: signing in is enough for History and Account; a ride goes
  // only once the account has agreed too and Para holds that, and waits on the phone until then.
  // Start shows on the session the phone stored; nothing is sent until the session check has its
  // answer (use-account-query.ts), and a send never signs in anonymously.
  const earlier = useEarlierQuestion(recording.saved, isSignedIn && hasAgreed, accountId);
  const uploads = useUploads(recording.saved, {
    accountId: ownerId,
    isSignedIn: isSignedIn && isAccountConfirmed(accountQuery),
    hasAgreed,
    isAgreementRecorded: agreement.isRecorded,
    earlier: earlier.choice,
  });
  return {
    recording,
    othersWaitingCount,
    accountGate,
    agreement,
    uploads,
    earlierQuestion: earlier.question,
  };
}

/** The recorder and what goes with it, from the RecorderHost around the page. */
export function useRecorderHost(): RecorderHostState {
  const host = useContext(RecorderHostContext);
  if (!host) throw new Error('The recorder is read outside RecorderHost.');
  return host;
}
