import { createContext, useContext } from 'react';

import { useAccountGate, type AccountGateState } from './account/use-account-gate';
import { useOtherAccountWatch } from './account/use-other-account-watch';
import { isAccountConfirmed, useAccountQuery } from './api/use-account-query';
import { agreedVersion } from './consent/agreement';
import { hasAgreed } from './consent/consent-version';
import type { EarlierQuestion } from './consent/earlier-recordings-panel';
import { useEarlierQuestion } from './consent/use-earlier-question';
import type { RecordingState } from './recorder/recording-state';
import { useRecording } from './recorder/use-recording';
import { useUploads, type Uploads } from './uploads/use-uploads';

/** What goes on whichever screen shows: the ride, its uploads, and whose they are. */
export interface RecorderHostState {
  /** The recorder, with its GPS watch and its wake lock. */
  recording: RecordingState;
  accountGate: AccountGateState;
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
  const consentVersion = agreedVersion(accountId);
  const recording = useRecording(consentVersion);
  // Signed in and agreed are two things: signing in is enough for History and Account; a ride goes
  // only once the account has agreed too, and waits on the phone until then. Start shows on the
  // session the phone stored; nothing is sent until the session check has its answer
  // (use-account-query.ts), and a send never signs in anonymously.
  const isSignedIn = accountGate === 'ready';
  const hasAgreedToTerms = hasAgreed(consentVersion);
  const earlier = useEarlierQuestion(recording.saved, isSignedIn && hasAgreedToTerms, accountId);
  const uploads = useUploads(recording.saved, {
    isSignedIn: isSignedIn && isAccountConfirmed(accountQuery),
    hasAgreed: hasAgreedToTerms,
    earlier: earlier.choice,
  });
  return { recording, accountGate, uploads, earlierQuestion: earlier.question };
}

/** The recorder and what goes with it, from the RecorderHost around the page. */
export function useRecorderHost(): RecorderHostState {
  const host = useContext(RecorderHostContext);
  if (!host) throw new Error('The recorder is read outside RecorderHost.');
  return host;
}
